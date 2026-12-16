import type { ReactNode } from 'react'
import { Chip } from '../../components/Chip/Chip'
import { YEARS } from './model'
import './TimelineHeader.css'

interface Props {
  activeYear: number
  onYear: (year: number) => void
  disabled?: boolean
  /** line above the title: what the axis holds, or what the filters leave */
  summary: ReactNode
}

export function TimelineHeader({ activeYear, onYear, disabled, summary }: Props) {
  return (
    <header className="tlhead">
      <div className="tlhead__title">
        <div className="t-label tlhead__summary" aria-live="polite">
          {summary}
        </div>
        <h1 className="t-display">Linha do tempo</h1>
      </div>
      <nav className="tlhead__years" aria-label="Ir para o ano">
        {YEARS.map((y) => (
          <Chip key={y} selected={!disabled && y === activeYear} disabled={disabled} onClick={() => onYear(y)}>
            {y}
          </Chip>
        ))}
      </nav>
    </header>
  )
}
