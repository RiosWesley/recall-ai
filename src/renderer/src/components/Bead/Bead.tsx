import type { ButtonHTMLAttributes } from 'react'
import { Orb } from '../Orb/Orb'
import { Icon, type IconName } from '../Icon/Icon'
import './Bead.css'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  /** accessible name; beads never show text */
  label: string
  size?: number
}

/** Glossy white glass button, the "+" from the reference. For key actions only. */
export function Bead({ icon, label, size = 56, className = '', ...rest }: Props) {
  return (
    <button type="button" className={`bead ${className}`} aria-label={label} title={label} {...rest}>
      <Orb size={size} intensity="clear" interactive glow="var(--fam-noir-2)">
        <span className="bead__pearl" />
      </Orb>
      <span className="bead__icon">
        <Icon name={icon} size={Math.round(size * 0.4)} />
      </span>
    </button>
  )
}
