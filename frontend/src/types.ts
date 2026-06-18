export type Candle = {
  start_time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  turnover: number
}

export type Ticker = {
  symbol: string
  last_price: number
  price_24h_pct: number
  high_price_24h: number
  low_price_24h: number
  turnover_24h: number
  volume_24h: number
}

export type OrderView = {
  order_id: string
  symbol: string
  side: string
  order_type: string
  order_status: string
  price: number
  qty: number
  created_time: number
}

export type NewsView = {
  id: number
  channel: string
  text: string
  tags: string[]
  published_at: string
}

export type TagCount = {
  tag: string
  count: number
}

export type AssetBalance = {
  coin: string
  wallet_balance: number
  available_to_withdraw: number
  usd_value: number
}

export type AiAnalyzeResponse = {
  trend: string
  confidence: number
  summary: string
  key_levels: number[]
  trade_signal: string
  hold_target: number | null
}
