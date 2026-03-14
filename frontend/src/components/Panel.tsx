import type { PropsWithChildren } from 'react'

type PanelProps = PropsWithChildren<{
  title: string
  subtitle?: string
  className?: string
}>

export function Panel({ title, subtitle, className, children }: PanelProps) {
  return (
    <section className={`panel ${className || ''}`.trim()}>
      <header className="panel-header">
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}
