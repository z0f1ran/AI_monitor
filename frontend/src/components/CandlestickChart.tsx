import { createChart, CrosshairMode, LineStyle, type IChartApi, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import type { Candle } from '../types'

type Props = {
  candles: Candle[]
}

export function CandlestickChart({ candles }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: 'transparent' },
        textColor: '#8d9db9',
        fontFamily: 'Manrope, Segoe UI, sans-serif',
      },
      grid: {
        vertLines: { color: '#1a2332', style: LineStyle.Dotted },
        horzLines: { color: '#1a2332', style: LineStyle.Dotted },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#56d7ff', labelBackgroundColor: '#172236' },
        horzLine: { color: '#56d7ff', labelBackgroundColor: '#172236' },
      },
      timeScale: {
        borderColor: '#293347',
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: '#293347',
        scaleMargins: { top: 0.05, bottom: 0.25 },
      },
    })

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#6ee7b7',
      downColor: '#f87171',
      borderUpColor: '#6ee7b7',
      borderDownColor: '#f87171',
      wickUpColor: '#6ee7b7',
      wickDownColor: '#f87171',
    })

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    })
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    })

    chartRef.current = chart
    candleSeriesRef.current = candleSeries
    volumeSeriesRef.current = volumeSeries

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.resize(containerRef.current.clientWidth, containerRef.current.clientHeight)
      }
    })
    observer.observe(containerRef.current)

    return () => {
      observer.disconnect()
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || !candles.length) return

    const candleData = candles.map((c) => ({
      time: Math.floor(c.start_time / 1000) as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }))

    const volumeData = candles.map((c) => ({
      time: Math.floor(c.start_time / 1000) as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? 'rgba(110,231,183,0.35)' : 'rgba(248,113,113,0.35)',
    }))

    candleSeriesRef.current.setData(candleData)
    volumeSeriesRef.current.setData(volumeData)
    chartRef.current?.timeScale().fitContent()
  }, [candles])

  return <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: 340 }} />
}
