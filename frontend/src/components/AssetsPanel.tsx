import type { AssetBalance } from '../types'
import { Panel } from './Panel'

type AssetsPanelProps = {
  assets: AssetBalance[]
}

export function AssetsPanel({ assets }: AssetsPanelProps) {
  const total = assets.reduce((sum, item) => sum + item.usd_value, 0)

  return (
    <Panel title="Активы" subtitle="Портфель и доступный баланс" className="panel-assets">
      <div className="assets-total">
        <span>Total</span>
        <strong>${total.toFixed(2)}</strong>
      </div>

      <div className="list assets-list">
        {assets.length ? (
          assets.map((item) => (
            <article key={item.coin} className="list-item">
              <div>
                <strong>{item.coin}</strong>
                <span>{item.wallet_balance.toFixed(6)}</span>
              </div>
              <div>
                <span>${item.usd_value.toFixed(2)}</span>
                <span>Free: {item.available_to_withdraw.toFixed(6)}</span>
              </div>
            </article>
          ))
        ) : (
          <p className="muted">Нет активов или недоступны ключи Bybit</p>
        )}
      </div>
    </Panel>
  )
}
