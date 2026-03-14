from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db_session
from app.repositories.news_repository import NewsRepository
from app.schemas import AiAnalyzeRequest, AiAnalyzeResponse, Candle
from app.services.ai_service import analyze_market
from app.services.bybit_service import BybitService

router = APIRouter(prefix="/ai", tags=["ai"])
bybit = BybitService()


@router.post("/analyze", response_model=AiAnalyzeResponse)
async def analyze(payload: AiAnalyzeRequest, session: AsyncSession = Depends(get_db_session)):
    rows = await bybit.get_klines(symbol=payload.symbol, interval=payload.interval, limit=payload.candles)
    candles = [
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
    news_items = await NewsRepository(session).latest(limit=payload.news_limit)
    news_texts = [item.text for item in news_items]
    return await analyze_market(candles=candles, news_texts=news_texts)
