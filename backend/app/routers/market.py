from fastapi import APIRouter, Query

from app.schemas import Candle, Ticker
from app.services.bybit_service import BybitService

router = APIRouter(prefix="/market", tags=["market"])
service = BybitService()


@router.get("/klines", response_model=list[Candle])
async def get_klines(
    symbol: str = Query(default="BTCUSDT"),
    interval: str = Query(default="15"),
    limit: int = Query(default=200, ge=1, le=1000),
):
    rows = await service.get_klines(symbol=symbol, interval=interval, limit=limit)
    return [
        Candle(
            start_time=int(row[0]),
            open=float(row[1]),
            high=float(row[2]),
            low=float(row[3]),
            close=float(row[4]),
            volume=float(row[5]),
            turnover=float(row[6]),
        )
        for row in rows
    ]


@router.get("/ticker", response_model=Ticker)
async def get_ticker(symbol: str = Query(default="BTCUSDT")):
    item = await service.get_ticker(symbol=symbol)
    return Ticker(
        symbol=item["symbol"],
        last_price=float(item["lastPrice"]),
        price_24h_pct=float(item["price24hPcnt"]) * 100,
        high_price_24h=float(item["highPrice24h"]),
        low_price_24h=float(item["lowPrice24h"]),
        turnover_24h=float(item["turnover24h"]),
        volume_24h=float(item["volume24h"]),
    )


@router.get("/symbols", response_model=list[str])
async def get_symbols():
    return await service.get_spot_symbols()


@router.get("/symbol-info")
async def get_symbol_info(symbol: str = Query(default="BTCUSDT")):
    return await service.get_symbol_info(symbol=symbol)
