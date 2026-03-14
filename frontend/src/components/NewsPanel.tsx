import { useState } from 'react'
import type { NewsView, TagCount } from '../types'
import { Panel } from './Panel'

type NewsPanelProps = {
  news: NewsView[]
  tags: TagCount[]
  activeTag: string | null
  onTagChange: (tag: string | null) => void
}

export function NewsPanel({ news, tags, activeTag, onTagChange }: NewsPanelProps) {
  const [expanded, setExpanded] = useState<number | null>(null)

  return (
    <Panel title="Новости" subtitle="Telegram" className="panel-news">
      {tags.length > 0 && (
        <div className="tag-filter">
          <button
            className={`tag-chip ${activeTag === null ? 'active' : ''}`}
            onClick={() => onTagChange(null)}
          >
            Все
          </button>
          {tags.slice(0, 20).map((t) => (
            <button
              key={t.tag}
              className={`tag-chip ${activeTag === t.tag ? 'active' : ''}`}
              onClick={() => onTagChange(activeTag === t.tag ? null : t.tag)}
            >
              #{t.tag}
              <span className="tag-count">{t.count}</span>
            </button>
          ))}
        </div>
      )}

      <div className="list news-list">
        {news.length ? (
          news.map((item) => (
            <article key={item.id} className="news-item">
              <header>
                <span className="news-channel">@{item.channel}</span>
                <time>{new Date(item.published_at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</time>
              </header>
              <p
                className={expanded === item.id ? '' : 'news-clamp'}
                onClick={() => setExpanded(expanded === item.id ? null : item.id)}
              >
                {item.text}
              </p>
              {item.tags.length > 0 && (
                <div className="news-tags">
                  {item.tags.map((tag) => (
                    <button
                      key={tag}
                      className={`tag-chip small ${activeTag === tag ? 'active' : ''}`}
                      onClick={() => onTagChange(activeTag === tag ? null : tag)}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))
        ) : (
          <p className="muted">Новостей пока нет</p>
        )}
      </div>
    </Panel>
  )
}
