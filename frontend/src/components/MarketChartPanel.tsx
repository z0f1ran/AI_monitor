import { useEffect, useState } from 'react'
import type { Candle, Ticker } from '../types'
import { CandlestickChart } from './CandlestickChart'
import { Panel } from './Panel'

const INTERVALS = [
  { value: '1', label: '1m' },
  { value: '5', label: '5m' },
  { value: '15', label: '15m' },
  { value: '30', label: '30m' },
  { value: '60', label: '1h' },
  { value: '240', label: '4h' },
  { value: 'D', label: '1D' },
]

type MarketChartPanelProps = {
  symbols: string[]
  symbol: string
  interval: string
  ticker: Ticker | null
  candles: Candle[]
  onSymbolChange: (value: string) => void
  onIntervalChange: (value: string) => void
}

export function MarketChartPanel({ symbols, symbol, interval, ticker, candles, onSymbolChange, onIntervalChange }: MarketChartPanelProps) {
  const listId = 'market-symbols-list'
  const [symbolDraft, setSymbolDraft] = useState(symbol)

  useEffect(() => {
    setSymbolDraft(symbol)
  }, [symbol])

  function applySymbol(value: string) {
    const next = value.toUpperCase().trim()
    if (next.length < 4) return
    if (symbols.includes(next)) {
      onSymbolChange(next)
      setSymbolDraft(next)
    }
  }

  function onSymbolKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      applySymbol(symbolDraft)
    }
  }

  return (
    <Panel title="График" subtitle="Свечи + объем" className="panel-chart">
      <div className="toolbar">
        <input
          className="symbol-input"
          list={listId}
          value={symbolDraft}
          onChange={(e) => setSymbolDraft(e.target.value.toUpperCase())}
          onBlur={() => applySymbol(symbolDraft)}
          onKeyDown={onSymbolKeyDown}
          placeholder="Например: BTCUSDT"
        />
        <datalist id={listId}>
          {symbols.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <span className="symbol-count">{symbols.length} symbols</span>

        <div className="interval-tabs">
          {INTERVALS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`interval-btn ${interval === item.value ? 'active' : ''}`}
              onClick={() => onIntervalChange(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {ticker ? (
          <div className={`ticker-chip ${ticker.price_24h_pct >= 0 ? 'up' : 'down'}`}>
            <strong>{ticker.last_price.toLocaleString('en-US', { maximumFractionDigits: 2 })}</strong>
            <span>{ticker.price_24h_pct >= 0 ? '+' : ''}{ticker.price_24h_pct.toFixed(2)}%</span>
          </div>
        ) : null}
      </div>

      <div className="chart-wrap">
        <CandlestickChart candles={candles} />
      </div>
    </Panel>
  )
}
