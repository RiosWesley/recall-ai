import { useId } from 'react'
import './Segmented.css'

export interface Option<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  legend: string
  /** hide the legend visually when the row already names it */
  hideLegend?: boolean
  value: T | undefined
  options: Option<T>[]
  onChange: (v: T) => void
  disabled?: boolean
}

/** A native radio group drawn as one pill track. Arrow keys move between options. */
export function Segmented<T extends string>({ legend, hideLegend, value, options, onChange, disabled }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="rk-seg" disabled={disabled}>
      <legend className={hideLegend ? 'visually-hidden' : 't-label'}>{legend}</legend>
      <div className="rk-seg__track">
        {options.map((o) => (
          <label key={o.value} className={`rk-seg__opt ${value === o.value ? 'is-on' : ''}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
