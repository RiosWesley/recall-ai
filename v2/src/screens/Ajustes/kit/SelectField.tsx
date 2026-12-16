import type { SelectHTMLAttributes } from 'react'
import { Glyph } from './Glyph'
import './SelectField.css'

interface Props extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  label: string
  hideLabel?: boolean
  options: { value: string; label: string }[]
  onChange: (v: string) => void
}

/** Native select styled like the Pessoas conversation filter. */
export function SelectField({ label, hideLabel, options, onChange, className = '', ...rest }: Props) {
  return (
    <label className={`rk-select ${className}`}>
      <span className={hideLabel ? 'visually-hidden' : 't-label'}>{label}</span>
      <span className="rk-select__box">
        <select onChange={(e) => onChange(e.target.value)} {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Glyph name="chevronDown" size={16} />
      </span>
    </label>
  )
}
