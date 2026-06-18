import { useCallback, useEffect, useMemo, useState } from 'react'
import ReactGridLayout, { verticalCompactor } from 'react-grid-layout'
import {
  fetchAiAnalysis,
  fetchAssets,
  fetchKlines,
  fetchNews,
  fetchNewsTags,
  fetchOrders,
  fetchSymbolInfo,
  fetchSymbols,
  fetchTicker,
  placeMarketOrder,
} from './api/client'
import { AiPanel } from './components/AiPanel'
import { AssetsPanel } from './components/AssetsPanel'
import { IndicatorsPanel } from './components/IndicatorsPanel'
import { MarketChartPanel } from './components/MarketChartPanel'
import { NewsPanel } from './components/NewsPanel'
import { OrdersPanel } from './components/OrdersPanel'
import type { AiAnalyzeResponse, AssetBalance, Candle, NewsView, OrderView, TagCount, Ticker } from './types'
import './App.css'

type DockLayoutItem = {
  i: string
  x: number
  y: number
  w: number
  h: number
  minW?: number
  minH?: number
}

type DockLayout = DockLayoutItem[]

const STORAGE_KEY = 'terminal-layout-v1'

const DEFAULT_LAYOUT: DockLayout = [
  { i: 'chart',  x: 0, y: 0, w: 8, h: 9, minW: 4, minH: 5 },
  { i: 'orders', x: 8, y: 0, w: 4, h: 5, minW: 3, minH: 4 },
  { i: 'ai',     x: 8, y: 5, w: 4, h: 7, minW: 3, minH: 4 },
  { i: 'news',   x: 0, y: 9, w: 6, h: 8, minW: 3, minH: 4 },
  { i: 'assets', x: 6, y: 9, w: 6, h: 8, minW: 3, minH: 4 },
  { i: 'indicators', x: 0, y: 17, w: 12, h: 5, minW: 4, minH: 4 },
]

function normalizeLayout(layout: DockLayout): DockLayout {
  const ids = new Set(layout.map((item) => item.i))
  const missing = DEFAULT_LAYOUT.filter((item) => !ids.has(item.i))
  return [...layout, ...missing]
}

function loadLayout(): DockLayout {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? normalizeLayout(JSON.parse(saved) as DockLayout) : DEFAULT_LAYOUT
  } catch {
    return DEFAULT_LAYOUT
  }
}

function App() {
  const defaultSymbols = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT']
  const [symbol, setSymbol] = useState('BTCUSDT')
  const [symbols, setSymbols] = useState<string[]>(defaultSymbols)
  const [interval, setInterval] = useState('15')
  const [orderQty, setOrderQty] = useState(0.001)
  const [layout, setLayout] = useState<DockLayout>(loadLayout)
  const [gridWidth, setGridWidth] = useState(() => window.innerWidth - 24)

  const [candles, setCandles] = useState<Candle[]>([])
  const [ticker, setTicker] = useState<Ticker | null>(null)
  const [orders, setOrders] = useState<OrderView[]>([])
  const [news, setNews] = useState<NewsView[]>([])
  const [tags, setTags] = useState<TagCount[]>([])
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [assets, setAssets] = useState<AssetBalance[]>([])
  const [analysis, setAnalysis] = useState<AiAnalyzeResponse | null>(null)
  const [analysisTime, setAnalysisTime] = useState<string | null>(null)
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [error, setError] = useState('')
  const [minOrderAmt, setMinOrderAmt] = useState(1)

  const portfolioTotal = useMemo(() => assets.reduce((sum, item) => sum + item.usd_value, 0), [assets])

  useEffect(() => {
    fetchSymbolInfo(symbol)
      .then((info) => setMinOrderAmt(info.minOrderAmt))
      .catch(() => setMinOrderAmt(1))
  }, [symbol])

  const loadMarket = useCallback(async () => {
    try {
      const [nextCandles, nextTicker, nextOrders] = await Promise.all([
        fetchKlines(symbol, interval, 220),
        fetchTicker(symbol),
        fetchOrders(symbol, 40),
      ])
      setCandles(nextCandles)
      setTicker(nextTicker)
      setOrders(nextOrders)
      setError('')
    } catch {
      setError('Не удалось загрузить рыночные данные')
    }
  }, [symbol, interval])

  const loadNews = useCallback(async () => {
    try {
      const [nextNews, nextTags] = await Promise.all([fetchNews(100, activeTag ?? undefined), fetchNewsTags()])
      setNews(nextNews)
      setTags(nextTags)
    } catch {
      setError('Не удалось загрузить новости')
    }
  }, [activeTag])

  const loadAssets = useCallback(async () => {
    try {
      setAssets(await fetchAssets())
    } catch {
      /* silent */
    }
  }, [])

  useEffect(() => { void loadMarket() }, [loadMarket])
  useEffect(() => { void loadNews() }, [loadNews])
  useEffect(() => { void loadAssets() }, [loadAssets])
  useEffect(() => {
    const loadSymbols = async () => {
      try {
        const list = await fetchSymbols()
        if (list.length) {
          setSymbols(list)
          if (!list.includes(symbol)) {
            setSymbol(list[0])
          }
        }
      } catch {
        setSymbols(defaultSymbols)
      }
    }
    void loadSymbols()
  }, [])

  useEffect(() => {
    const marketTimer = window.setInterval(() => void loadMarket(), 8000)
    const feedsTimer  = window.setInterval(() => { void loadNews(); void loadAssets() }, 60000)
    return () => { window.clearInterval(marketTimer); window.clearInterval(feedsTimer) }
  }, [loadMarket, loadNews, loadAssets])

  useEffect(() => {
    const onResize = () => setGridWidth(Math.max(window.innerWidth - 24, 320))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  function compactLayout(input: DockLayout): DockLayout {
    const clone = input.map((item) => ({ ...item }))
    return verticalCompactor.compact(clone, 12) as DockLayout
  }

  function handleLayoutChange(next: DockLayout) {
    const packed = compactLayout(next)
    setLayout(packed)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(packed))
  }

  function resetLayout() {
    setLayout(DEFAULT_LAYOUT)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_LAYOUT))
  }

  async function submitOrder(side: 'Buy' | 'Sell') {
    try {
      await placeMarketOrder(symbol, side, orderQty)
      await loadMarket()
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(detail ?? 'Не удалось отправить ордер')
    }
  }

  async function runAi() {
    setIsAiLoading(true)
    try {
      setAnalysis(await fetchAiAnalysis(symbol, interval))
      setAnalysisTime(new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }))
      setError('')
    } catch {
      setError('Не удалось получить AI-анализ')
    } finally {
      setIsAiLoading(false)
    }
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <div className="topbar-brand">
          <h1>Spot Terminal</h1>
          <p>Bybit · Telegram · AI</p>
        </div>
        <div className="top-stats">
          <button type="button" className="layout-btn" onClick={() => setLayout((prev) => compactLayout(prev))}>Уплотнить</button>
          <button type="button" className="layout-btn" onClick={resetLayout}>Сброс</button>
          {ticker && (
            <span className={`top-price ${ticker.price_24h_pct >= 0 ? 'up' : 'down'}`}>
              {symbol} {ticker.last_price.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              <em>{ticker.price_24h_pct >= 0 ? '+' : ''}{ticker.price_24h_pct.toFixed(2)}%</em>
            </span>
          )}
          <span>Портфель: <strong>${portfolioTotal.toFixed(2)}</strong></span>
        </div>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      <ReactGridLayout
        className="terminal-grid"
        layout={layout}
        width={gridWidth}
        gridConfig={{ cols: 12, rowHeight: 56, margin: [10, 10], containerPadding: [0, 0] }}
        dragConfig={{ handle: '.panel-header', threshold: 2 }}
        resizeConfig={{ enabled: true, handles: ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] }}
        onLayoutChange={(next) => handleLayoutChange(next as DockLayout)}
      >
        <div key="chart">
          <MarketChartPanel symbols={symbols} symbol={symbol} interval={interval} ticker={ticker} candles={candles} onSymbolChange={setSymbol} onIntervalChange={setInterval} />
        </div>
        <div key="orders">
          <OrdersPanel orders={orders} orderQty={orderQty} setOrderQty={setOrderQty} onBuy={() => void submitOrder('Buy')} onSell={() => void submitOrder('Sell')} price={ticker ? ticker.last_price : null} minOrderAmt={minOrderAmt} />
        </div>
        <div key="news">
          <NewsPanel news={news} tags={tags} activeTag={activeTag} onTagChange={setActiveTag} />
        </div>
        <div key="ai">
          <AiPanel analysis={analysis} isLoading={isAiLoading} analysisTime={analysisTime} onRun={() => void runAi()} />
        </div>
        <div key="assets">
          <AssetsPanel assets={assets} />
        </div>
        <div key="indicators">
          <IndicatorsPanel symbol={symbol} interval={interval} candles={candles} ticker={ticker} />
        </div>
      </ReactGridLayout>
    </main>
  )
}

export default App
