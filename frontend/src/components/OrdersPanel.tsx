import type { OrderView } from '../types'
import { Panel } from './Panel'

type OrdersPanelProps = {
  orders: OrderView[]
  onBuy: () => void
  onSell: () => void
  orderQty: number
  setOrderQty: (value: number) => void
  price: number | null
  minOrderAmt: number
}

export function OrdersPanel({ orders, onBuy, onSell, orderQty, setOrderQty, price, minOrderAmt }: OrdersPanelProps) {
  const usdValue = price !== null && price > 0 ? orderQty * price : null
  const belowMin = usdValue !== null && usdValue < minOrderAmt

  return (
    <Panel title="Заявки" subtitle="Рыночные buy/sell + история" className="panel-orders">
      <div className="trade-actions">
        <input
          type="number"
          min={0.0001}
          step={0.0001}
          value={orderQty}
          onChange={(event) => setOrderQty(Number(event.target.value))}
        />
        <button className="btn buy" onClick={onBuy} disabled={belowMin}>
          Buy
        </button>
        <button className="btn sell" onClick={onSell} disabled={belowMin}>
          Sell
        </button>
      </div>
      {usdValue !== null && (
        <div className={`order-usd-equiv${belowMin ? ' order-usd-warn' : ''}`}>
          {belowMin
            ? <>⚠ минимум ${minOrderAmt} &nbsp;·&nbsp; сейчас ≈ <strong>{usdValue.toFixed(4)}</strong> USD</>
            : <>≈ <strong>{usdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> USD</>
          }
        </div>
      )}

      <div className="list orders-list">
        {orders.length ? (
          orders.map((item) => (
            <article key={item.order_id} className="list-item">
              <div>
                <strong>{item.side}</strong>
                <span>{item.symbol}</span>
              </div>
              <div>
                <span>{item.qty}</span>
                <span>{item.order_status}</span>
              </div>
            </article>
          ))
        ) : (
          <p className="muted">Нет данных по заявкам</p>
        )}
      </div>
    </Panel>
  )
}
