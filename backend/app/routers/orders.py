from fastapi import APIRouter, HTTPException, Query

from app.schemas import MarketOrderRequest, OrderView
from app.services.bybit_service import BybitService

router = APIRouter(prefix="/orders", tags=["orders"])
service = BybitService()


@router.post("/market")
async def place_market_order(payload: MarketOrderRequest):
    try:
        result = await service.place_market_order(
            symbol=payload.symbol,
            side=payload.side,
            qty=payload.qty,
            market_unit=payload.market_unit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"ok": True, "result": result.get("result", {})}


@router.get("/history", response_model=list[OrderView])
async def get_order_history(
    symbol: str = Query(default="BTCUSDT"),
    limit: int = Query(default=50, ge=1, le=50),
):
    rows = await service.get_order_history(symbol=symbol, limit=limit, open_only=1)
    return [
        OrderView(
            order_id=row.get("orderId", ""),
            symbol=row.get("symbol", ""),
            side=row.get("side", ""),
            order_type=row.get("orderType", ""),
            order_status=row.get("orderStatus", ""),
            price=float(row.get("price") or 0),
            qty=float(row.get("qty") or 0),
            created_time=int(row.get("createdTime") or 0),
        )
        for row in rows
    ]
