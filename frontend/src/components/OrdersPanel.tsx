import type { OrderView } from '../types'
import { Panel } from './Panel'

type OrdersPanelProps = {
  orders: OrderView[]
  onBuy: () => void
  onSell: () => void
  orderQty: number
  setOrderQty: (value: number) => void
  price: number | null
}

export function OrdersPanel({ orders, onBuy, onSell, orderQty, setOrderQty, price }: OrdersPanelProps) {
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
        <button className="btn buy" onClick={onBuy}>
          Buy
        </button>
        <button className="btn sell" onClick={onSell}>
          Sell
        </button>
      </div>
      {price !== null && price > 0 && (
        <div className="order-usd-equiv">
          ≈ <strong>{(orderQty * price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> USD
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
