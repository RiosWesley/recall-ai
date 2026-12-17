import type { ButtonHTMLAttributes } from 'react'
import './Chip.css'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean
  /** optional count shown after the label */
  count?: number
}

/** Filter/toggle chip: a small lit pill, ink when selected. */
export function Chip({ selected = false, count, children, className = '', ...rest }: Props) {
  return (
    <button type="button" aria-pressed={selected} className={`chip ${selected ? 'is-selected' : ''} ${className}`} {...rest}>
      {children}
      {count !== undefined && <span className="chip__count">{count}</span>}
    </button>
  )
}
