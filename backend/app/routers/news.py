import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db_session
from app.repositories.news_repository import NewsRepository
from app.schemas import NewsView, TagCount

router = APIRouter(prefix="/news", tags=["news"])


@router.get("", response_model=list[NewsView])
async def get_news(
    limit: int = Query(default=100, ge=1, le=500),
    tag: str | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
):
    repository = NewsRepository(session)
    rows = await repository.latest(limit=limit, tag=tag)
    return [
        NewsView(
            id=row.id,
            channel=row.channel,
            text=row.text,
            tags=json.loads(row.tags_json or "[]"),
            published_at=row.published_at,
        )
        for row in rows
    ]


@router.get("/tags", response_model=list[TagCount])
async def get_tags(session: AsyncSession = Depends(get_db_session)):
    repository = NewsRepository(session)
    return await repository.all_tags()
