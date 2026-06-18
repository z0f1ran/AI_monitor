from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class Candle(BaseModel):
    start_time: int
    open: float
    high: float
    low: float
    close: float
    volume: float
    turnover: float


class Ticker(BaseModel):
    symbol: str
    last_price: float
    price_24h_pct: float
    high_price_24h: float
    low_price_24h: float
    turnover_24h: float
    volume_24h: float


class MarketOrderRequest(BaseModel):
    symbol: str = Field(..., examples=["BTCUSDT"])
    side: Literal["Buy", "Sell"]
    qty: float = Field(..., gt=0)
    market_unit: Literal["baseCoin", "quoteCoin"] | None = None


class OrderView(BaseModel):
    order_id: str
    symbol: str
    side: str
    order_type: str
    order_status: str
    price: float
    qty: float
    created_time: int


class NewsView(BaseModel):
    id: int
    channel: str
    text: str
    tags: list[str]
    published_at: datetime


class TagCount(BaseModel):
    tag: str
    count: int


class AssetBalance(BaseModel):
    coin: str
    wallet_balance: float
    available_to_withdraw: float
    usd_value: float


class AiAnalyzeRequest(BaseModel):
    symbol: str = Field(default="BTCUSDT")
    interval: str = Field(default="15")
    candles: int = Field(default=120, ge=30, le=1000)
    news_limit: int = Field(default=20, ge=1, le=200)


class AiAnalyzeResponse(BaseModel):
    trend: str
    confidence: float
    summary: str
    key_levels: list[float]
    trade_signal: str = "wait"          # buy | sell | wait
    hold_target: float | None = None    # target price if buy/sell
