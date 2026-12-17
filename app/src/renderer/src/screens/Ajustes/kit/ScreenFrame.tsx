import type { ReactNode } from 'react'
import './ScreenFrame.css'

interface Props {
  /** eyebrow above the title; only data (a count, a state) */
  label?: ReactNode
  title: string
  /** extra content under the title in the left column */
  aside?: ReactNode
  children: ReactNode
  /** remount key for the stage so step changes settle like destinations do */
  stageKey?: string
  stageLabel?: string
  /** a stage that reads in columns (cards, tiles, a table) may grow wider in a wide window */
  wide?: boolean
}

/**
 * The Pessoas layout shared by Importar, Processamento and Ajustes: a quiet left
 * column that says where you are, and a stage that scrolls on its own.
 */
export function ScreenFrame({ label, title, aside, children, stageKey, stageLabel, wide }: Props) {
  return (
    <div className="rk-frame">
      <aside className="rk-frame__aside">
        {label && <p className="t-label">{label}</p>}
        <h1 className="t-display rk-frame__title">{title}</h1>
        {aside}
      </aside>
      <section className="rk-frame__stage" aria-label={stageLabel}>
        <div className={`rk-frame__inner rm-fade ${wide ? 'rk-frame__inner--wide' : ''}`} key={stageKey}>
          {children}
        </div>
      </section>
    </div>
  )
}
