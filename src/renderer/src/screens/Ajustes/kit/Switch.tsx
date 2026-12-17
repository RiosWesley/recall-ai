import type { InputHTMLAttributes } from 'react'
import './Switch.css'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  /** when a settings row already shows the label, keep it for screen readers only */
  hideText?: boolean
}

/** Native checkbox with role="switch": keyboard, focus and screen readers for free. */
export function Switch({ checked, onChange, label, hideText, disabled, ...rest }: Props) {
  return (
    <label className={`rk-switch ${disabled ? 'is-disabled' : ''}`}>
      <span className={hideText ? 'visually-hidden' : 'rk-switch__label'}>{label}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} {...rest} />
      <span className="rk-switch__track" aria-hidden>
        <span className="rk-switch__thumb" />
      </span>
    </label>
  )
}
