import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { familyOf } from '../../components/PersonOrb/PersonOrb'
import type { Moment } from '../LinhaDoTempo/moments'
import { BOX, joins, slots } from './clusterLayout'
import { ClusterFloor } from './ClusterFloor'
import { useClusterLife } from './useClusterLife'
import './MemoryCluster.css'

export interface ClusterItem {
  moment: Moment
  /** "Há um ano", "Há 2 meses": when, in words */
  when: string
}

interface Props {
  items: ClusterItem[]
  selectedId: string
  onSelect: (id: string) => void
}

/**
 * The opening moment: memories as a dense body of glass, sized by how much they
 * matter today, the nearer ones larger and in front. Memories that share a
 * person and touch are joined by a liquid neck. Glass carries no text; the
 * caption below names what the pointer or focus is on, and choosing one opens
 * it beside the cluster. The chosen one swells and takes the light.
 */
/** the settle-in plays on the first visit of the session only */
let entered = false

export function MemoryCluster({ items, selectedId, onSelect }: Props) {
  const [settled] = useState(() => entered)
  useEffect(() => {
    entered = true
  }, [])
  const [hovered, setHovered] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const shown = items.find((i) => i.moment.id === hovered)
  const placed = items.slice(0, slots.length)
  const pairs = useMemo(() => joins(items.slice(0, slots.length).map((i) => i.moment)), [items])
  useClusterLife(box, pairs)
  const family = (i: number) => familyOf(placed[i].moment.personIds[0])
  return (
    <div className={`cluster ${settled ? 'is-settled' : ''}`}>
      <div className="cluster__box" role="group" aria-label="Lembranças" ref={box}>
        <ClusterFloor families={placed.map((_, i) => family(i))} pairs={pairs} selected={placed.findIndex((i) => i.moment.id === selectedId)} />
        {placed.map((item, i) => {
          const s = slots[i]
          const selected = item.moment.id === selectedId
          const style = {
            left: `${(s.x / BOX.w) * 100}%`,
            top: `${(s.y / BOX.h) * 100}%`,
            '--d': `${(s.d / BOX.w) * 100}cqw`,
            '--i': i,
            zIndex: selected ? slots.length + 1 : slots.length - i,
          } as CSSProperties
          return (
            <button
              key={item.moment.id}
              type="button"
              aria-pressed={selected}
              aria-label={`${item.when}: ${item.moment.title}`}
              className={`cluster__orb rm-fade ${selected ? 'is-selected' : ''}`}
              style={style}
              onClick={() => onSelect(item.moment.id)}
              onPointerEnter={() => setHovered(item.moment.id)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(item.moment.id)}
              onBlur={() => setHovered(null)}
            >
              <span className="cluster__drift" data-drift>
                <Orb size={s.d} glow={tone(family(i), 2)} interactive style={{ '--s': 'var(--d)' } as CSSProperties}>
                  <SignatureFill seed={item.moment.id} family={family(i)} kind="memory" />
                </Orb>
              </span>
            </button>
          )
        })}
      </div>
      <p className="cluster__caption" aria-hidden>
        {shown && (
          <>
            <span>{shown.when}</span> {shown.moment.title}
          </>
        )}
      </p>
    </div>
  )
}
