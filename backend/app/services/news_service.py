from __future__ import annotations

import re
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession
from telethon import TelegramClient

from app.config import settings
from app.repositories.news_repository import NewsRepository


def extract_tags(text: str) -> list[str]:
    return list({tag.lower() for tag in re.findall(r'(?<!\w)[#$]([\w\d_]+)', text)})


class NewsService:
    def is_configured(self) -> bool:
        return bool(settings.telegram_api_id and settings.telegram_api_hash and settings.telegram_channel_list())

    async def pull_latest_news(self, session: AsyncSession, per_channel_limit: int = 20) -> int:
        if not self.is_configured():
            return 0

        channels = settings.telegram_channel_list()
        repository = NewsRepository(session)
        inserted = 0

        client = TelegramClient(settings.telegram_session_name, settings.telegram_api_id, settings.telegram_api_hash)
        await client.start(phone=settings.telegram_phone)
        async with client:
            for channel in channels:
                messages = await client.get_messages(channel, limit=per_channel_limit)
                for message in messages:
                    if not message or not message.id or not message.message:
                        continue
                    exists = await repository.exists(channel=channel, message_id=message.id)
                    if exists:
                        continue
                    dt = message.date
                    if dt.tzinfo is not None:
                        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
                    tags = extract_tags(message.message)
                    await repository.add(
                        channel=channel,
                        message_id=message.id,
                        text=message.message,
                        published_at=dt or datetime.utcnow(),
                        tags=tags,
                    )
                    inserted += 1

        await self.backfill_tags(session=session, repository=repository)

        await session.commit()
        return inserted

    async def backfill_tags(self, session: AsyncSession, repository: NewsRepository) -> int:
        rows = await repository.rows_with_empty_tags(limit=2000)
        updated = 0
        for row in rows:
            tags = extract_tags(row.text or "")
            if not tags:
                continue
            await repository.update_tags(row=row, tags=tags)
            updated += 1
        if updated:
            await session.flush()
        return updated
