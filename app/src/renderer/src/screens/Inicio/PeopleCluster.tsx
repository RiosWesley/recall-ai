import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { UiPerson } from '../../../../shared/api.ts'
import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { familyOf } from '../../components/PersonOrb/PersonOrb'
import { plural } from '../../lib/format'
import { BOX, joins, slots } from './clusterLayout'
import { ClusterFloor } from './ClusterFloor'
import { useClusterLife } from './useClusterLife'
import './PeopleCluster.css'

interface Props {
  /** most present first: the first takes the largest slot */
  people: UiPerson[]
  /** the one that swells toward you: the person of the day */
  selectedId: string
  /** opens that person; the glass that was clicked is where the sheet's orb flies from */
  onOpen: (id: string, orb: Element | null) => void
}

/** the settle-in plays on the first visit of the session only */
let entered = false

/**
 * The opening moment: the people you hear from most as a dense body of glass,
 * sized by how much they wrote. Neighbours who share a chat are joined by a liquid
 * neck. Glass carries no text; the caption below names what the pointer or focus
 * is on, and choosing one opens that person.
 */
export function PeopleCluster({ people, selectedId, onOpen }: Props) {
  const [settled] = useState(() => entered)
  useEffect(() => {
    entered = true
  }, [])
  const [hovered, setHovered] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const placed = useMemo(() => people.slice(0, slots.length), [people])
  const shown = placed.find((p) => p.id === hovered)
  const pairs = useMemo(() => joins(placed), [placed])
  useClusterLife(box, pairs)
  return (
    <div className={`cluster ${settled ? 'is-settled' : ''}`}>
      <div className="cluster__box" role="group" aria-label="Pessoas" ref={box}>
        <ClusterFloor families={placed.map((p) => familyOf(p.id))} pairs={pairs} selected={placed.findIndex((p) => p.id === selectedId)} />
        {placed.map((p, i) => {
          const s = slots[i]
          const selected = p.id === selectedId
          const family = familyOf(p.id)
          const style = {
            left: `${(s.x / BOX.w) * 100}%`,
            top: `${(s.y / BOX.h) * 100}%`,
            '--d': `${(s.d / BOX.w) * 100}cqw`,
            '--i': i,
            zIndex: selected ? slots.length + 1 : slots.length - i,
          } as CSSProperties
          return (
            <button
              key={p.id}
              type="button"
              aria-label={`Abrir ${p.name}`}
              className={`cluster__orb rm-fade ${selected ? 'is-selected' : ''}`}
              style={style}
              onClick={(e) => onOpen(p.id, e.currentTarget.querySelector('.orb'))}
              onPointerEnter={() => setHovered(p.id)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(p.id)}
              onBlur={() => setHovered(null)}
            >
              <span className="cluster__drift" data-drift>
                <Orb size={s.d} glow={tone(family, 2)} interactive style={{ '--s': 'var(--d)' } as CSSProperties}>
                  <SignatureFill seed={p.id} family={family} />
                </Orb>
              </span>
            </button>
          )
        })}
      </div>
      <p className="cluster__caption" aria-hidden>
        {shown && (
          <>
            <span>{plural(shown.messages, 'mensagem', 'mensagens')}</span> {shown.name}
          </>
        )}
      </p>
    </div>
  )
}
