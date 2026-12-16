import type { CSSProperties } from 'react'
import { personById } from '../../fixtures/index.ts'
import { PersonOrb, familyOf } from '../../components/PersonOrb/PersonOrb'
import { LiquidNeck } from '../../components/Orb/LiquidNeck'
import './ParticipantStack.css'

interface Props {
  /** other participants, most active first */
  ids: string[]
  size: number
  max: number
}

/**
 * The people of one conversation as a short chain of glass joined by liquid:
 * the chat is what binds them. Each keeps their circle's colour; names stay off the glass.
 */
export function ParticipantStack({ ids, size, max }: Props) {
  const shown = ids.slice(0, max)
  const more = ids.length - shown.length
  const names = ids.map((id) => personById.get(id)?.name).join(', ')
  const gap = Math.round(size * 0.16)
  const r = size / 2
  const w = shown.length * size + (shown.length - 1) * gap
  const at = (i: number) => ({ x: r + i * (size + gap), y: r, r })
  return (
    <span className="pstack" style={{ '--gap': `${gap}px` } as CSSProperties} role="img" aria-label={names} title={names}>
      <span className="pstack__chain">
        {shown.length > 1 && (
          <svg className="pstack__necks" width={w} height={size} viewBox={`0 0 ${w} ${size}`} aria-hidden>
            {shown.slice(1).map((id, i) => (
              <LiquidNeck key={id} id={`ps-${size}-${shown[i]}-${id}`} a={at(i)} b={at(i + 1)} fa={familyOf(shown[i])} fb={familyOf(id)} width={size * 0.2} alpha={0.85} />
            ))}
          </svg>
        )}
        {shown.map((id) => (
          <PersonOrb key={id} personId={id} size={size} highlight={0.85} />
        ))}
      </span>
      {more > 0 && <span className="pstack__more">+{more}</span>}
    </span>
  )
}
