import type { ReactNode } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import './FieldSelect.css'

interface Props {
  label: string
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  children: ReactNode
}

/** Native select, styled flat. Native keeps keyboard and screen-reader behaviour for free. */
export function FieldSelect({ label, value, onChange, disabled, children }: Props) {
  return (
    <label className="fselect">
      <span className="t-label">{label}</span>
      <span className="fselect__box">
        <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          {children}
        </select>
        <Icon name="chevronDown" size={16} />
      </span>
    </label>
  )
}
