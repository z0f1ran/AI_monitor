import axios from 'axios'
import type { AiAnalyzeResponse, AssetBalance, Candle, NewsView, OrderView, TagCount, Ticker } from '../types'

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL,
  timeout: 15000,
})

export async function fetchKlines(symbol: string, interval: string, limit = 240): Promise<Candle[]> {
  const response = await api.get<Candle[]>('/api/market/klines', {
    params: { symbol, interval, limit },
  })
  return response.data
}

export async function fetchTicker(symbol: string): Promise<Ticker> {
  const response = await api.get<Ticker>('/api/market/ticker', {
    params: { symbol },
  })
  return response.data
}

export async function fetchSymbols(): Promise<string[]> {
  const response = await api.get<string[]>('/api/market/symbols')
  return response.data
}

export async function fetchOrders(symbol: string, limit = 50): Promise<OrderView[]> {
  const response = await api.get<OrderView[]>('/api/orders/history', {
    params: { symbol, limit },
  })
  return response.data
}

export async function placeMarketOrder(symbol: string, side: 'Buy' | 'Sell', qty: number) {
  const response = await api.post('/api/orders/market', { symbol, side, qty })
  return response.data
}

export async function fetchSymbolInfo(symbol: string): Promise<{ minOrderAmt: number; minQty: number; qtyStep: number }> {
  const response = await api.get('/api/market/symbol-info', { params: { symbol } })
  return response.data
}

export async function fetchNews(limit = 100, tag?: string): Promise<NewsView[]> {
  const response = await api.get<NewsView[]>('/api/news', {
    params: tag ? { limit, tag } : { limit },
  })
  return response.data
}

export async function fetchNewsTags(): Promise<TagCount[]> {
  const response = await api.get<TagCount[]>('/api/news/tags')
  return response.data
}

export async function fetchAssets(): Promise<AssetBalance[]> {
  const response = await api.get<AssetBalance[]>('/api/assets/balances')
  return response.data
}

export async function fetchAiAnalysis(symbol: string, interval: string): Promise<AiAnalyzeResponse> {
  const response = await api.post<AiAnalyzeResponse>('/api/ai/analyze', {
    symbol,
    interval,
    candles: 220,
    news_limit: 50,
  })
  return response.data
}
