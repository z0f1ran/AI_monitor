from __future__ import annotations

import json
import statistics
from typing import Any, Sequence

import httpx

from app.config import settings
from app.schemas import AiAnalyzeResponse, Candle


def sma(values: Sequence[float], period: int) -> list[float]:
    out: list[float] = []
    for index in range(len(values)):
        if index + 1 < period:
            out.append(values[index])
            continue
        out.append(sum(values[index + 1 - period : index + 1]) / period)
    return out


def ema(values: Sequence[float], period: int) -> list[float]:
    if not values:
        return []
    alpha = 2 / (period + 1)
    result = [values[0]]
    for value in values[1:]:
        result.append(alpha * value + (1 - alpha) * result[-1])
    return result


def rsi(values: Sequence[float], period: int = 14) -> list[float]:
    if len(values) < 2:
        return [50.0 for _ in values]
    gains = [0.0]
    losses = [0.0]
    for i in range(1, len(values)):
        delta = values[i] - values[i - 1]
        gains.append(max(delta, 0.0))
        losses.append(abs(min(delta, 0.0)))
    avg_gain = sma(gains, period)
    avg_loss = sma(losses, period)
    out: list[float] = []
    for g, l in zip(avg_gain, avg_loss):
        if l == 0:
            out.append(100.0)
            continue
        rs = g / l
        out.append(100 - (100 / (1 + rs)))
    return out


def _compute_stats(candles: list[Candle]) -> dict[str, Any]:
    closes = [c.close for c in candles]
    short = ema(closes, 9)
    long_ema = ema(closes, 21)
    momentum = rsi(closes, 14)
    trend = "neutral"
    score = 0.5
    if short[-1] > long_ema[-1] and momentum[-1] > 52:
        trend = "bullish"
        score = 0.72
    elif short[-1] < long_ema[-1] and momentum[-1] < 48:
        trend = "bearish"
        score = 0.72
    recent = closes[-30:]
    return {
        "closes": closes,
        "trend": trend,
        "score": score,
        "rsi": momentum[-1],
        "support": min(recent),
        "resistance": max(recent),
        "mean_price": statistics.mean(recent),
        "std_price": statistics.pstdev(recent) if len(recent) > 1 else 0,
        "current_price": closes[-1],
        "short_ema": short[-1],
        "long_ema": long_ema[-1],
    }


def _local_fallback(stats: dict[str, Any], news_texts: list[str]) -> AiAnalyzeResponse:
    score = stats["score"]
    trend = stats["trend"]
    news_bias = "нейтральный"
    if news_texts:
        lower_news = " ".join(news_texts).lower()
        positive_words = ("рост", "buy", "bull", "adoption", "etf", "памп")
        negative_words = ("падение", "sell", "bear", "hack", "ban", "скам")
        pos = sum(lower_news.count(w) for w in positive_words)
        neg = sum(lower_news.count(w) for w in negative_words)
        if pos > neg:
            news_bias = "позитивный"
            score = min(score + 0.08, 0.95)
        elif neg > pos:
            news_bias = "негативный"
            score = min(score + 0.08, 0.95)
    mean_price = stats["mean_price"]
    std_price = stats["std_price"]
    summary = (
        f"Тренд: {trend}. RSI: {stats['rsi']:.1f}. "
        f"Новостной фон: {news_bias}. "
        f"Ожидаемый диапазон: {mean_price - std_price:.2f} — {mean_price + std_price:.2f}."
    )
    return AiAnalyzeResponse(
        trend=trend,
        confidence=round(score, 2),
        summary=summary,
        key_levels=[round(stats["support"], 2), round(mean_price, 2), round(stats["resistance"], 2)],
        trade_signal="buy" if trend == "bullish" else "sell" if trend == "bearish" else "wait",
        hold_target=round(stats["resistance"], 2) if trend == "bullish" else round(stats["support"], 2) if trend == "bearish" else None,
    )


async def _call_openrouter(stats: dict[str, Any], news_texts: list[str]) -> AiAnalyzeResponse:
    news_block = "\n".join(news_texts[:10]) if news_texts else "Нет новостей"
    prompt = (
        "Ты — профессиональный трейдинг аналитик. Проанализируй рыночные данные и дай краткий прогноз.\n\n"
        "Технические данные:\n"
        f"- Текущая цена: {stats['current_price']:.4f}\n"
        f"- Тренд EMA9/EMA21: {stats['trend']} (EMA9={stats['short_ema']:.4f}, EMA21={stats['long_ema']:.4f})\n"
        f"- RSI(14): {stats['rsi']:.1f}\n"
        f"- Поддержка: {stats['support']:.4f}, Сопротивление: {stats['resistance']:.4f}\n"
        f"- Средняя цена: {stats['mean_price']:.4f}\n\n"
        f"Последние новости (Telegram):\n{news_block}\n\n"
        "Ответ строго в JSON без markdown:\n"
        '{"trend": "bullish"|"bearish"|"neutral", "confidence": 0.0-1.0, '
        '"summary": "<2-4 предложения на русском>", "key_levels": [support, mean, resistance], '
        '"trade_signal": "buy"|"sell"|"wait", "hold_target": <целевая цена числом если buy/sell, иначе null}'
    )
    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:8000",
    }
    body = {
        "model": settings.openrouter_model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.3,
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post("https://openrouter.ai/api/v1/chat/completions", headers=headers, json=body)
    response.raise_for_status()
    content = response.json()["choices"][0]["message"]["content"].strip()
    if content.startswith("```"):
        lines = content.splitlines()
        end = -1 if lines[-1].strip() == "```" else len(lines)
        content = "\n".join(lines[1:end])
    data = json.loads(content)
    return AiAnalyzeResponse(
        trend=str(data.get("trend", "neutral")),
        confidence=float(data.get("confidence", 0.5)),
        summary=str(data.get("summary", "")),
        key_levels=[float(v) for v in data.get("key_levels", [])],
        trade_signal=str(data.get("trade_signal", "wait")),
        hold_target=float(data["hold_target"]) if data.get("hold_target") is not None else None,
    )


async def analyze_market(candles: list[Candle], news_texts: list[str]) -> AiAnalyzeResponse:
    if len(candles) < 20:
        return AiAnalyzeResponse(
            trend="neutral",
            confidence=0.2,
            summary="Недостаточно данных для анализа",
            key_levels=[],
        )
    stats = _compute_stats(candles)
    if not settings.openrouter_api_key:
        return _local_fallback(stats, news_texts)
    try:
        return await _call_openrouter(stats, news_texts)
    except Exception:
        return _local_fallback(stats, news_texts)
