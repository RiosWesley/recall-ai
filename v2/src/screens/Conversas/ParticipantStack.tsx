import type { CSSProperties } from 'react'
import { personById } from '../../fixtures/index.ts'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import './ParticipantStack.css'

interface Props {
  /** other participants, most active first */
  ids: string[]
  size: number
  max: number
}

/** Overlapping glass orbs; the circle's colour family shows through them. Names stay off the glass. */
export function ParticipantStack({ ids, size, max }: Props) {
  const shown = ids.slice(0, max)
  const more = ids.length - shown.length
  const names = ids.map((id) => personById.get(id)?.name).join(', ')
  return (
    <span className="pstack" style={{ '--o': `${-Math.round(size * 0.3)}px` } as CSSProperties} role="img" aria-label={names} title={names}>
      {shown.map((id, i) => (
        <span key={id} className="pstack__item" style={{ zIndex: max - i }}>
          <PersonOrb personId={id} size={size} highlight={0.85} />
        </span>
      ))}
      {more > 0 && <span className="pstack__more">+{more}</span>}
    </span>
  )
}
