import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Candle, Ticker } from '../types'
import { Panel } from './Panel'

type IndicatorsPanelProps = {
  symbol: string
  interval: string
  candles: Candle[]
  ticker: Ticker | null
}

type Signal = 'buy' | 'sell' | 'neutral'

type ToggleKey = 'smaEma' | 'rsi' | 'macd' | 'atr' | 'price'

function emaSeries(values: number[], period: number): number[] {
  if (!values.length) return []
  const alpha = 2 / (period + 1)
  const out = [values[0]]
  for (let i = 1; i < values.length; i += 1) {
    out.push(values[i] * alpha + out[i - 1] * (1 - alpha))
  }
  return out
}

function smaSeries(values: number[], period: number): number[] {
  return values.map((_, idx) => {
    if (idx + 1 < period) return values[idx]
    const slice = values.slice(idx + 1 - period, idx + 1)
    return slice.reduce((sum, value) => sum + value, 0) / period
  })
}

function rsiSeries(values: number[], period = 14): number[] {
  if (values.length < 2) return values.map(() => 50)
  const gains = [0]
  const losses = [0]
  for (let i = 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1]
    gains.push(Math.max(delta, 0))
    losses.push(Math.abs(Math.min(delta, 0)))
  }
  const avgGain = smaSeries(gains, period)
  const avgLoss = smaSeries(losses, period)
  return avgGain.map((g, i) => {
    const l = avgLoss[i]
    if (l === 0) return 100
    const rs = g / l
    return 100 - 100 / (1 + rs)
  })
}

function atrSeries(candles: Candle[], period = 14): number[] {
  if (candles.length < 2) return candles.map(() => 0)
  const tr: number[] = [0]
  for (let i = 1; i < candles.length; i += 1) {
    const h = candles[i].high
    const l = candles[i].low
    const p = candles[i - 1].close
    tr.push(Math.max(h - l, Math.abs(h - p), Math.abs(l - p)))
  }
  return smaSeries(tr, period)
}

function bollinger(closes: number[], period = 20, mult = 2): { upper: number[]; middle: number[]; lower: number[] } {
  const middle = smaSeries(closes, period)
  const upper = closes.map((_, idx) => {
    if (idx + 1 < period) return closes[idx]
    const window = closes.slice(idx + 1 - period, idx + 1)
    const mean = middle[idx]
    const variance = window.reduce((sum, item) => sum + (item - mean) ** 2, 0) / period
    const std = Math.sqrt(variance)
    return mean + mult * std
  })
  const lower = closes.map((_, idx) => {
    if (idx + 1 < period) return closes[idx]
    const window = closes.slice(idx + 1 - period, idx + 1)
    const mean = middle[idx]
    const variance = window.reduce((sum, item) => sum + (item - mean) ** 2, 0) / period
    const std = Math.sqrt(variance)
    return mean - mult * std
  })
  return { upper, middle, lower }
}

function stochastic(candles: Candle[], period = 14): { k: number[]; d: number[] } {
  const k = candles.map((_, idx) => {
    if (idx + 1 < period) return 50
    const window = candles.slice(idx + 1 - period, idx + 1)
    const low = Math.min(...window.map((item) => item.low))
    const high = Math.max(...window.map((item) => item.high))
    const close = candles[idx].close
    const range = Math.max(high - low, 1e-8)
    return ((close - low) / range) * 100
  })
  const d = smaSeries(k, 3)
  return { k, d }
}

function cci(candles: Candle[], period = 20): number[] {
  const typical = candles.map((c) => (c.high + c.low + c.close) / 3)
  const smaTp = smaSeries(typical, period)
  return typical.map((tp, idx) => {
    if (idx + 1 < period) return 0
    const window = typical.slice(idx + 1 - period, idx + 1)
    const mean = smaTp[idx]
    const meanDeviation = window.reduce((sum, item) => sum + Math.abs(item - mean), 0) / period
    const divisor = 0.015 * Math.max(meanDeviation, 1e-8)
    return (tp - mean) / divisor
  })
}

function vwapSeries(candles: Candle[]): number[] {
  let cumulativePV = 0
  let cumulativeVol = 0
  return candles.map((c) => {
    const typical = (c.high + c.low + c.close) / 3
    cumulativePV += typical * c.volume
    cumulativeVol += c.volume
    return cumulativeVol > 0 ? cumulativePV / cumulativeVol : typical
  })
}

function obvSeries(candles: Candle[]): number[] {
  if (!candles.length) return []
  const out = [0]
  for (let i = 1; i < candles.length; i += 1) {
    const prev = candles[i - 1].close
    const curr = candles[i].close
    const vol = candles[i].volume
    if (curr > prev) out.push(out[i - 1] + vol)
    else if (curr < prev) out.push(out[i - 1] - vol)
    else out.push(out[i - 1])
  }
  return out
}

function macdSeries(values: number[]): { line: number[]; signal: number[]; hist: number[] } {
  const fast = emaSeries(values, 12)
  const slow = emaSeries(values, 26)
  const line = values.map((_, i) => (fast[i] ?? 0) - (slow[i] ?? 0))
  const signal = emaSeries(line, 9)
  const hist = line.map((v, i) => v - (signal[i] ?? 0))
  return { line, signal, hist }
}

function signalClass(signal: Signal): string {
  if (signal === 'buy') return 'sig-buy'
  if (signal === 'sell') return 'sig-sell'
  return 'sig-neutral'
}

function signalLabel(signal: Signal): string {
  if (signal === 'buy') return 'BUY'
  if (signal === 'sell') return 'SELL'
  return 'NEUTRAL'
}

type MiniChartProps = {
  values: number[]
  color: string
}

type InfoBadgeProps = {
  text: string
}

function InfoBadge({ text }: InfoBadgeProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [tipPos, setTipPos] = useState<{ left: number; top: number } | null>(null)

  function showTip() {
    if (!ref.current) return
    const rect = ref.current.getBoundingClientRect()
    setTipPos({
      left: Math.min(rect.left, window.innerWidth - 270),
      top: rect.bottom + 6,
    })
  }

  return (
    <span
      ref={ref}
      className="indicator-info"
      onMouseEnter={showTip}
      onMouseLeave={() => setTipPos(null)}
      role="img"
      aria-label="indicator description"
    >
      ?
      {tipPos && createPortal(
        <span
          className="indicator-tooltip"
          style={{ position: 'fixed', left: tipPos.left, top: tipPos.top }}
        >
          {text}
        </span>,
        document.body
      )}
    </span>
  )
}

function MiniChart({ values, color }: MiniChartProps) {
  const points = useMemo(() => {
    if (values.length < 2) return ''
    const v = values.slice(-40)
    const min = Math.min(...v)
    const max = Math.max(...v)
    const range = Math.max(max - min, 1e-8)
    return v
      .map((item, index) => {
        const x = (index / (v.length - 1)) * 100
        const y = 100 - ((item - min) / range) * 100
        return `${x},${y}`
      })
      .join(' ')
  }, [values])

  return (
    <svg className="mini-chart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2" points={points} />
    </svg>
  )
}

export function IndicatorsPanel({ symbol, interval, candles, ticker }: IndicatorsPanelProps) {
  const [enabled, setEnabled] = useState<Record<ToggleKey, boolean>>({
    price: true,
    smaEma: true,
    rsi: true,
    macd: true,
    atr: true,
  })

  const closes = useMemo(() => candles.map((item) => item.close), [candles])

  const data = useMemo(() => {
    const price = closes
    const sma20 = smaSeries(closes, 20)
    const ema50 = emaSeries(closes, 50)
    const rsi14 = rsiSeries(closes, 14)
    const atr14 = atrSeries(candles, 14)
    const macd = macdSeries(closes)
    const bb = bollinger(closes, 20, 2)
    const stoch = stochastic(candles, 14)
    const cci20 = cci(candles, 20)
    const vwap = vwapSeries(candles)
    const obv = obvSeries(candles)

    const lastPrice = price.at(-1) ?? 0
    const lastSma20 = sma20.at(-1) ?? 0
    const lastEma50 = ema50.at(-1) ?? 0
    const lastRsi14 = rsi14.at(-1) ?? 50
    const lastAtr14 = atr14.at(-1) ?? 0
    const lastMacd = macd.line.at(-1) ?? 0
    const lastSignal = macd.signal.at(-1) ?? 0
    const lastHist = macd.hist.at(-1) ?? 0
    const lastUpper = bb.upper.at(-1) ?? 0
    const lastMiddle = bb.middle.at(-1) ?? 0
    const lastLower = bb.lower.at(-1) ?? 0
    const percentB = (lastUpper - lastLower) > 0 ? (lastPrice - lastLower) / (lastUpper - lastLower) : 0.5
    const lastK = stoch.k.at(-1) ?? 50
    const lastD = stoch.d.at(-1) ?? 50
    const lastCci = cci20.at(-1) ?? 0
    const lastVwap = vwap.at(-1) ?? lastPrice
    const lastObv = obv.at(-1) ?? 0

    const priceSignal: Signal = ticker ? (ticker.price_24h_pct > 0 ? 'buy' : ticker.price_24h_pct < 0 ? 'sell' : 'neutral') : 'neutral'
    const smaSignal: Signal = lastSma20 > lastEma50 ? 'buy' : lastSma20 < lastEma50 ? 'sell' : 'neutral'
    const rsiSignal: Signal = lastRsi14 < 30 ? 'buy' : lastRsi14 > 70 ? 'sell' : 'neutral'
    const macdSignal: Signal = lastHist > 0 ? 'buy' : lastHist < 0 ? 'sell' : 'neutral'
    const atrSignal: Signal = lastAtr14 > (lastPrice * 0.01) ? 'sell' : lastAtr14 < (lastPrice * 0.003) ? 'buy' : 'neutral'
    const bbSignal: Signal = percentB < 0.2 ? 'buy' : percentB > 0.8 ? 'sell' : 'neutral'
    const stochSignal: Signal = lastK < 20 && lastD < 20 ? 'buy' : lastK > 80 && lastD > 80 ? 'sell' : 'neutral'
    const cciSignal: Signal = lastCci < -100 ? 'buy' : lastCci > 100 ? 'sell' : 'neutral'
    const vwapSignal: Signal = lastPrice > lastVwap ? 'buy' : lastPrice < lastVwap ? 'sell' : 'neutral'
    const obvSignal: Signal = (obv.at(-1) ?? 0) > (obv.at(-6) ?? 0) ? 'buy' : (obv.at(-1) ?? 0) < (obv.at(-6) ?? 0) ? 'sell' : 'neutral'

    return {
      series: {
        price,
        sma20,
        ema50,
        rsi14,
        atr14,
        macdLine: macd.line,
        macdHist: macd.hist,
        bbBand: bb.middle,
        stochK: stoch.k,
        cci20,
        vwap,
        obv,
      },
      values: {
        lastPrice,
        lastSma20,
        lastEma50,
        lastRsi14,
        lastAtr14,
        lastMacd,
        lastSignal,
        lastHist,
        lastUpper,
        lastMiddle,
        lastLower,
        percentB,
        lastK,
        lastD,
        lastCci,
        lastVwap,
        lastObv,
      },
      signals: { priceSignal, smaSignal, rsiSignal, macdSignal, atrSignal, bbSignal, stochSignal, cciSignal, vwapSignal, obvSignal },
    }
  }, [candles, closes, ticker])

  const toggleItems: Array<{ key: ToggleKey; label: string }> = [
    { key: 'price', label: 'Price' },
    { key: 'smaEma', label: 'SMA/EMA' },
    { key: 'rsi', label: 'RSI' },
    { key: 'macd', label: 'MACD' },
    { key: 'atr', label: 'ATR' },
  ]

  return (
    <Panel title="Индикаторы" subtitle={`${symbol} · ${interval}`} className="panel-indicators">
      <div className="indicator-toggles">
        {toggleItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`toggle-chip ${enabled[item.key] ? 'on' : 'off'}`}
            onClick={() => setEnabled((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="indicators-grid">
        {enabled.price && (
          <div className="indicator-card">
            <div className="indicator-head">
              <span className="indicator-name">Last Price <InfoBadge text="Текущая цена инструмента. Сигнал берется по изменению за 24 часа." /></span>
              <span className={`signal-badge ${signalClass(data.signals.priceSignal)}`}>{signalLabel(data.signals.priceSignal)}</span>
            </div>
            <strong>{data.values.lastPrice.toFixed(4)}</strong>
            <MiniChart values={data.series.price} color="#56d7ff" />
          </div>
        )}

        {enabled.smaEma && (
          <div className="indicator-card">
            <div className="indicator-head">
              <span className="indicator-name">SMA20 / EMA50 <InfoBadge text="SMA20 — средняя за 20 свечей, EMA50 — экспоненциальная за 50. SMA выше EMA может указывать на усиление тренда." /></span>
              <span className={`signal-badge ${signalClass(data.signals.smaSignal)}`}>{signalLabel(data.signals.smaSignal)}</span>
            </div>
            <strong>{data.values.lastSma20.toFixed(4)} / {data.values.lastEma50.toFixed(4)}</strong>
            <MiniChart values={data.series.sma20.map((v, i) => v - (data.series.ema50[i] ?? 0))} color="#f59e0b" />
          </div>
        )}

        {enabled.rsi && (
          <div className="indicator-card">
            <div className="indicator-head">
              <span className="indicator-name">RSI14 <InfoBadge text="Индекс относительной силы. Выше 70 — перекупленность, ниже 30 — перепроданность." /></span>
              <span className={`signal-badge ${signalClass(data.signals.rsiSignal)}`}>{signalLabel(data.signals.rsiSignal)}</span>
            </div>
            <strong>{data.values.lastRsi14.toFixed(2)}</strong>
            <MiniChart values={data.series.rsi14} color="#a78bfa" />
          </div>
        )}

        {enabled.macd && (
          <div className="indicator-card">
            <div className="indicator-head">
              <span className="indicator-name">MACD <InfoBadge text="MACD показывает силу импульса. Hist > 0 часто трактуют как бычий импульс, Hist < 0 как медвежий." /></span>
              <span className={`signal-badge ${signalClass(data.signals.macdSignal)}`}>{signalLabel(data.signals.macdSignal)}</span>
            </div>
            <strong>{data.values.lastMacd.toFixed(5)}</strong>
            <em>Signal {data.values.lastSignal.toFixed(5)} · Hist {data.values.lastHist.toFixed(5)}</em>
            <MiniChart values={data.series.macdHist} color="#34d399" />
          </div>
        )}

        {enabled.atr && (
          <div className="indicator-card">
            <div className="indicator-head">
              <span className="indicator-name">ATR14 <InfoBadge text="Средний истинный диапазон. Чем выше ATR, тем выше текущая волатильность рынка." /></span>
              <span className={`signal-badge ${signalClass(data.signals.atrSignal)}`}>{signalLabel(data.signals.atrSignal)}</span>
            </div>
            <strong>{data.values.lastAtr14.toFixed(4)}</strong>
            <MiniChart values={data.series.atr14} color="#f97316" />
          </div>
        )}

        <div className="indicator-card">
          <div className="indicator-head">
            <span className="indicator-name">Bollinger %B <InfoBadge text="Положение цены внутри полос Боллинджера: ниже 0.2 ближе к нижней границе, выше 0.8 ближе к верхней." /></span>
            <span className={`signal-badge ${signalClass(data.signals.bbSignal)}`}>{signalLabel(data.signals.bbSignal)}</span>
          </div>
          <strong>{(data.values.percentB * 100).toFixed(1)}%</strong>
          <em>U {data.values.lastUpper.toFixed(4)} · M {data.values.lastMiddle.toFixed(4)} · L {data.values.lastLower.toFixed(4)}</em>
          <MiniChart values={data.series.bbBand} color="#60a5fa" />
        </div>

        <div className="indicator-card">
          <div className="indicator-head">
            <span className="indicator-name">Stochastic (14,3) <InfoBadge text="Осциллятор скорости движения цены. Зоны: выше 80 перекупленность, ниже 20 перепроданность." /></span>
            <span className={`signal-badge ${signalClass(data.signals.stochSignal)}`}>{signalLabel(data.signals.stochSignal)}</span>
          </div>
          <strong>K {data.values.lastK.toFixed(2)} · D {data.values.lastD.toFixed(2)}</strong>
          <MiniChart values={data.series.stochK} color="#22d3ee" />
        </div>

        <div className="indicator-card">
          <div className="indicator-head">
            <span className="indicator-name">CCI20 <InfoBadge text="Commodity Channel Index. Значения выше +100 и ниже -100 часто используют как сигналы экстремума." /></span>
            <span className={`signal-badge ${signalClass(data.signals.cciSignal)}`}>{signalLabel(data.signals.cciSignal)}</span>
          </div>
          <strong>{data.values.lastCci.toFixed(2)}</strong>
          <MiniChart values={data.series.cci20} color="#f472b6" />
        </div>

        <div className="indicator-card">
          <div className="indicator-head">
            <span className="indicator-name">VWAP <InfoBadge text="Volume Weighted Average Price. Цена выше VWAP обычно трактуется как локально сильнее среднего исполнения." /></span>
            <span className={`signal-badge ${signalClass(data.signals.vwapSignal)}`}>{signalLabel(data.signals.vwapSignal)}</span>
          </div>
          <strong>{data.values.lastVwap.toFixed(4)}</strong>
          <em>Δ {(data.values.lastPrice - data.values.lastVwap).toFixed(4)}</em>
          <MiniChart values={data.series.vwap} color="#fde047" />
        </div>

        <div className="indicator-card">
          <div className="indicator-head">
            <span className="indicator-name">OBV <InfoBadge text="On-Balance Volume. Показывает, подтверждается ли движение цены направлением объемов." /></span>
            <span className={`signal-badge ${signalClass(data.signals.obvSignal)}`}>{signalLabel(data.signals.obvSignal)}</span>
          </div>
          <strong>{data.values.lastObv.toFixed(0)}</strong>
          <MiniChart values={data.series.obv} color="#4ade80" />
        </div>
      </div>
    </Panel>
  )
}
