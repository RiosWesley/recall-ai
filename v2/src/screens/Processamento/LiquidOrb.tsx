import type { CSSProperties } from 'react'
import { Orb } from '../../components/Orb/Orb'
import { tone, type Family } from '../../components/Orb/families'
import './LiquidOrb.css'

interface Props {
  size: number
  /** 0..1 */
  level: number
  family: Family
  /** the surface moves only while work is actually happening */
  running?: boolean
  tracking?: boolean
}

/**
 * A glass bead filling like a liquid: the one job in focus. One family only,
 * no text on the glass (the numbers sit beside it). Level changes glide.
 */
export function LiquidOrb({ size, level, family, running = false, tracking = false }: Props) {
  const vars = {
    '--lq-level': `${Math.round(level * 1000) / 10}%`,
    '--lq-1': tone(family, 1),
    '--lq-2': tone(family, 2),
    '--lq-3': tone(family, 3),
    '--lq-4': tone(family, 4),
  } as CSSProperties
  return (
    <Orb size={size} glow={tone(family, 2)} tracking={tracking} lens={size >= 120}>
      <span className={`lq ${running ? 'is-running' : ''}`} style={vars}>
        <span className="lq__body" />
        <span className="lq__surface" />
      </span>
    </Orb>
  )
}
