from fastapi import APIRouter

from app.schemas import AssetBalance
from app.services.bybit_service import BybitService

router = APIRouter(prefix="/assets", tags=["assets"])
service = BybitService()


@router.get("/balances", response_model=list[AssetBalance])
async def get_balances():
    rows = await service.get_balances()
    result: list[AssetBalance] = []
    for row in rows:
        wallet = float(row.get("walletBalance") or 0)
        usd_value = float(row.get("usdValue") or 0)
        if wallet <= 0:
            continue
        result.append(
            AssetBalance(
                coin=row.get("coin", ""),
                wallet_balance=wallet,
                available_to_withdraw=float(row.get("availableToWithdraw") or 0),
                usd_value=usd_value,
            )
        )
    result.sort(key=lambda x: x.usd_value, reverse=True)
    return result
