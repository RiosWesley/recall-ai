import type { ButtonHTMLAttributes } from 'react'
import './Chip.css'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean
  /** optional count shown after the label */
  count?: number
}

/** Flat, opaque filter/toggle chip. Never glass. */
export function Chip({ selected = false, count, children, className = '', ...rest }: Props) {
  return (
    <button type="button" aria-pressed={selected} className={`chip ${selected ? 'is-selected' : ''} ${className}`} {...rest}>
      {children}
      {count !== undefined && <span className="chip__count">{count}</span>}
    </button>
  )
}
