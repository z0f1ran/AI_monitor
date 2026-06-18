from __future__ import annotations

import hashlib
import hmac
import json
import time
from typing import Any

import httpx

from app.config import settings


class BybitService:
    def __init__(self) -> None:
        host = "https://api-testnet.bybit.com" if settings.bybit_use_testnet else "https://api.bybit.com"
        self.base_url = host

    async def get_klines(self, symbol: str, interval: str, limit: int = 200, category: str = "spot") -> list[list[str]]:
        params = {
            "category": category,
            "symbol": symbol.upper(),
            "interval": interval,
            "limit": min(max(limit, 1), 1000),
        }
        payload = await self._public_get("/v5/market/kline", params)
        rows = payload.get("result", {}).get("list", [])
        return list(reversed(rows))

    async def get_ticker(self, symbol: str, category: str = "spot") -> dict[str, Any]:
        params = {"category": category, "symbol": symbol.upper()}
        payload = await self._public_get("/v5/market/tickers", params)
        items = payload.get("result", {}).get("list", [])
        if not items:
            raise ValueError("Ticker not found")
        return items[0]

    async def get_spot_symbols(self) -> list[str]:
        symbols: list[str] = []
        cursor: str | None = None

        while True:
            params: dict[str, Any] = {
                "category": "spot",
                "status": "Trading",
                "limit": 1000,
            }
            if cursor:
                params["cursor"] = cursor

            payload = await self._public_get("/v5/market/instruments-info", params)
            result = payload.get("result", {})
            items = result.get("list", [])

            for item in items:
                symbol = item.get("symbol", "")
                if symbol.endswith("USDT"):
                    symbols.append(symbol)

            cursor = result.get("nextPageCursor") or None
            if not cursor:
                break

        unique = sorted(set(symbols))
        return unique

    async def get_symbol_info(self, symbol: str) -> dict[str, Any]:
        params = {"category": "spot", "symbol": symbol.upper()}
        payload = await self._public_get("/v5/market/instruments-info", params)
        items = payload.get("result", {}).get("list", [])
        if not items:
            raise ValueError(f"Symbol {symbol} not found")
        item = items[0]
        lot = item.get("lotSizeFilter", {})
        return {
            "minOrderAmt": float(lot.get("minOrderAmt", 1)),
            "minQty": float(lot.get("minOrderQty", 0)),
            "qtyStep": float(lot.get("basePrecision", 0.00001)),
        }

    async def place_market_order(self, symbol: str, side: str, qty: float, market_unit: str | None = None) -> dict[str, Any]:
        body: dict[str, Any] = {
            "category": "spot",
            "symbol": symbol.upper(),
            "side": side,
            "orderType": "Market",
            "qty": str(qty),
            "timeInForce": "IOC",
        }
        if market_unit:
            body["marketUnit"] = market_unit
        return await self._private_post("/v5/order/create", body)

    async def get_order_history(self, symbol: str, limit: int = 50, open_only: int = 1) -> list[dict[str, Any]]:
        params = {
            "category": "spot",
            "symbol": symbol.upper(),
            "openOnly": open_only,
            "limit": min(max(limit, 1), 50),
        }
        payload = await self._private_get("/v5/order/realtime", params)
        return payload.get("result", {}).get("list", [])

    async def get_balances(self) -> list[dict[str, Any]]:
        params = {"accountType": "UNIFIED"}
        payload = await self._private_get("/v5/account/wallet-balance", params)
        account_list = payload.get("result", {}).get("list", [])
        if not account_list:
            return []
        return account_list[0].get("coin", [])

    async def _public_get(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        async with httpx.AsyncClient(base_url=self.base_url, timeout=15.0) as client:
            response = await client.get(path, params=params)
        response.raise_for_status()
        data = response.json()
        self._validate_ret_code(data)
        return data

    async def _private_get(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        self._ensure_credentials()
        sorted_params = dict(sorted(params.items()))
        query = "&".join(f"{k}={v}" for k, v in sorted_params.items())
        timestamp = str(int(time.time() * 1000))
        recv_window = str(settings.bybit_recv_window)
        sign_payload = f"{timestamp}{settings.bybit_api_key}{recv_window}{query}"
        signature = self._sign(sign_payload)
        headers = {
            "X-BAPI-API-KEY": settings.bybit_api_key,
            "X-BAPI-SIGN": signature,
            "X-BAPI-TIMESTAMP": timestamp,
            "X-BAPI-RECV-WINDOW": recv_window,
        }
        async with httpx.AsyncClient(base_url=self.base_url, timeout=15.0) as client:
            response = await client.get(path, params=sorted_params, headers=headers)
        response.raise_for_status()
        data = response.json()
        self._validate_ret_code(data)
        return data

    async def _private_post(self, path: str, body: dict[str, Any]) -> dict[str, Any]:
        self._ensure_credentials()
        timestamp = str(int(time.time() * 1000))
        recv_window = str(settings.bybit_recv_window)
        body_json = json.dumps(body, separators=(",", ":"))
        sign_payload = f"{timestamp}{settings.bybit_api_key}{recv_window}{body_json}"
        signature = self._sign(sign_payload)
        headers = {
            "X-BAPI-API-KEY": settings.bybit_api_key,
            "X-BAPI-SIGN": signature,
            "X-BAPI-TIMESTAMP": timestamp,
            "X-BAPI-RECV-WINDOW": recv_window,
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(base_url=self.base_url, timeout=20.0) as client:
            response = await client.post(path, content=body_json, headers=headers)
        response.raise_for_status()
        data = response.json()
        self._validate_ret_code(data)
        return data

    @staticmethod
    def _sign(payload: str) -> str:
        return hmac.new(settings.bybit_api_secret.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()

    @staticmethod
    def _validate_ret_code(data: dict[str, Any]) -> None:
        if data.get("retCode", -1) != 0:
            raise ValueError(f"Bybit error: {data.get('retCode')} {data.get('retMsg')}")

    @staticmethod
    def _ensure_credentials() -> None:
        if not settings.bybit_api_key or not settings.bybit_api_secret:
            raise ValueError("Bybit credentials are not configured")
