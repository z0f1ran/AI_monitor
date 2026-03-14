from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.db import Base, engine
from app.routers import ai, assets, market, news, orders
from app.tasks import news_polling_loop

stop_event = asyncio.Event()
news_task: asyncio.Task | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    global news_task
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        try:
            await conn.execute(text("ALTER TABLE news_items ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]'"))
        except Exception:
            pass

    stop_event.clear()
    news_task = asyncio.create_task(news_polling_loop(stop_event))
    try:
        yield
    finally:
        stop_event.set()
        if news_task:
            await news_task


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(market.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(news.router, prefix="/api")
app.include_router(ai.router, prefix="/api")
app.include_router(assets.router, prefix="/api")


@app.get("/health")
async def healthcheck():
    return {"status": "ok"}
