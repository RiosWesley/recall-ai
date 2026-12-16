import { useState, type CSSProperties } from 'react'
import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { familyOf } from '../../components/PersonOrb/PersonOrb'
import type { Moment } from '../LinhaDoTempo/moments'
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

/** Slots in a 560×460 box: centre and diameter. The first two hold "neste dia", the rest recent moments. */
const BOX = { w: 560, h: 460 }
const slots = [
  { x: 262, y: 236, d: 200 },
  { x: 404, y: 144, d: 148 },
  { x: 150, y: 134, d: 112 },
  { x: 376, y: 322, d: 96 },
  { x: 154, y: 322, d: 80 },
  { x: 274, y: 362, d: 64 },
]

/**
 * The opening moment: memories as overlapping glass, sized by how much they
 * matter today. Glass carries no text; the caption below names what the
 * pointer or focus is on, and choosing one opens it beside the cluster.
 */
export function MemoryCluster({ items, selectedId, onSelect }: Props) {
  const [hovered, setHovered] = useState<string | null>(null)
  const shown = items.find((i) => i.moment.id === hovered)
  return (
    <div className="cluster">
      <div className="cluster__box" role="group" aria-label="Lembranças">
        {items.slice(0, slots.length).map((item, i) => {
          const s = slots[i]
          const family = familyOf(item.moment.personIds[0])
          const selected = item.moment.id === selectedId
          const style = {
            left: `${(s.x / BOX.w) * 100}%`,
            top: `${(s.y / BOX.h) * 100}%`,
            '--d': `${(s.d / BOX.w) * 100}cqw`,
            '--i': i,
          } as CSSProperties
          return (
            <button
              key={item.moment.id}
              type="button"
              aria-pressed={selected}
              aria-label={`${item.when}: ${item.moment.title}`}
              className={`cluster__orb ${selected ? 'is-selected' : ''}`}
              style={style}
              onClick={() => onSelect(item.moment.id)}
              onPointerEnter={() => setHovered(item.moment.id)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(item.moment.id)}
              onBlur={() => setHovered(null)}
            >
              <Orb size={s.d} glow={tone(family, 2)} interactive lens={selected} tracking={selected} style={{ '--s': 'var(--d)' } as CSSProperties}>
                <SignatureFill seed={item.moment.id} family={family} kind="memory" />
              </Orb>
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
