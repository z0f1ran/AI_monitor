from __future__ import annotations

import asyncio
import logging

from app.config import settings
from app.db import SessionLocal
from app.services.news_service import NewsService

logger = logging.getLogger(__name__)


async def news_polling_loop(stop_event: asyncio.Event) -> None:
    service = NewsService()
    try:
        await asyncio.wait_for(stop_event.wait(), timeout=5.0)
    except TimeoutError:
        pass

    while not stop_event.is_set():
        try:
            async with SessionLocal() as session:
                inserted = await service.pull_latest_news(session=session)
                if inserted:
                    logger.info("Inserted news items: %s", inserted)
        except Exception as exc:
            logger.exception("News polling failed: %s", exc)

        try:
            await asyncio.wait_for(stop_event.wait(), timeout=settings.news_poll_interval_seconds)
        except TimeoutError:
            continue
