import type { AiAnalyzeResponse } from '../types'
import { Panel } from './Panel'

type AiPanelProps = {
  analysis: AiAnalyzeResponse | null
  isLoading: boolean
  analysisTime: string | null
  onRun: () => void
}

const TREND_CONFIG = {
  bullish:  { label: 'BULLISH ↑',  color: '#6ee7b7', bg: 'rgba(110,231,183,0.12)' },
  bearish:  { label: 'BEARISH ↓',  color: '#f87171', bg: 'rgba(248,113,113,0.12)' },
  neutral:  { label: 'НЕЙТРАЛЬНО', color: '#94a3b8', bg: 'rgba(148,163,184,0.10)' },
} as const

export function AiPanel({ analysis, isLoading, analysisTime, onRun }: AiPanelProps) {
  const trend = analysis ? (TREND_CONFIG[analysis.trend as keyof typeof TREND_CONFIG] ?? TREND_CONFIG.neutral) : null
  const pct = analysis ? Math.round(analysis.confidence * 100) : 0
  const [support, target, resistance] = analysis?.key_levels ?? []

  return (
    <Panel title="Нейросеть" subtitle={analysisTime ? `Обновлено: ${analysisTime}` : 'Аналитика + прогноз'} className="panel-ai">
      <button className="btn run" onClick={onRun} disabled={isLoading}>
        {isLoading ? '⏳ Анализирую...' : '⚡ Запустить анализ'}
      </button>

      {analysis ? (
        <div className="ai-result">
          <div className="trend-badge" style={{ color: trend?.color, background: trend?.bg }}>
            {trend?.label}
          </div>

          <div className="confidence-wrap">
            <div className="confidence-label">
              <span>Уверенность</span>
              <strong style={{ color: trend?.color }}>{pct}%</strong>
            </div>
            <div className="confidence-bar">
              <div className="confidence-fill" style={{ width: `${pct}%`, background: trend?.color }} />
            </div>
          </div>

          <p className="ai-summary">{analysis.summary}</p>

          {support !== undefined && (
            <div className="key-levels">
              <div className="level-item">
                <span className="level-label">Поддержка</span>
                <strong style={{ color: '#6ee7b7' }}>{support.toFixed(2)}</strong>
              </div>
              <div className="level-item">
                <span className="level-label">Среднее</span>
                <strong style={{ color: '#94a3b8' }}>{target?.toFixed(2)}</strong>
              </div>
              <div className="level-item">
                <span className="level-label">Сопротивление</span>
                <strong style={{ color: '#f87171' }}>{resistance?.toFixed(2)}</strong>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="muted" style={{ marginTop: 14 }}>Нажми «Запустить анализ» — модель получит свечи + новости и выдаст прогноз</p>
      )}
    </Panel>
  )
}
