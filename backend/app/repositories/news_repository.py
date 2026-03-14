import json

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import NewsItem


class NewsRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def exists(self, channel: str, message_id: int) -> bool:
        stmt = select(NewsItem.id).where(NewsItem.channel == channel, NewsItem.message_id == message_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none() is not None

    async def add(self, channel: str, message_id: int, text: str, published_at, tags: list[str] | None = None):
        item = NewsItem(
            channel=channel,
            message_id=message_id,
            text=text,
            tags_json=json.dumps(tags or []),
            published_at=published_at,
        )
        self.session.add(item)

    async def latest(self, limit: int = 100, tag: str | None = None) -> list[NewsItem]:
        stmt = select(NewsItem).order_by(desc(NewsItem.published_at))
        if tag:
            stmt = stmt.limit(limit * 10)
        else:
            stmt = stmt.limit(limit)
        result = await self.session.execute(stmt)
        rows = list(result.scalars().all())
        if tag:
            rows = [r for r in rows if tag.lower() in json.loads(r.tags_json or "[]")][:limit]
        return rows

    async def all_tags(self) -> list[dict]:
        stmt = select(NewsItem.tags_json)
        result = await self.session.execute(stmt)
        counts: dict[str, int] = {}
        for (tags_json,) in result.fetchall():
            for t in json.loads(tags_json or "[]"):
                counts[t] = counts.get(t, 0) + 1
        return [{"tag": t, "count": c} for t, c in sorted(counts.items(), key=lambda x: -x[1])]

    async def rows_with_empty_tags(self, limit: int = 1000) -> list[NewsItem]:
        stmt = (
            select(NewsItem)
            .where((NewsItem.tags_json.is_(None)) | (NewsItem.tags_json == "[]"))
            .order_by(desc(NewsItem.published_at))
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def update_tags(self, row: NewsItem, tags: list[str]) -> None:
        row.tags_json = json.dumps(tags or [])
