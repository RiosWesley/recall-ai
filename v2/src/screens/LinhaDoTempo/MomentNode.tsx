import type { CSSProperties } from 'react'
import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { familyOf } from '../../components/PersonOrb/PersonOrb'
import { formatDate } from '../../lib/format'
import { MAX_ORB, MIN_ORB, type Placed } from './model'
import './MomentNode.css'

interface Props {
  placed: Placed
  /** px the label slides to stay inside the view, and whether it still does not fit */
  label: { shift: number; clipped: boolean }
  muted: boolean
  selected: boolean
  onOpen: (id: string, orb: Element | null) => void
}

/** A moment resting on the river: glass orb at its day, as large as it matters, flat title and date beside it. */
export function MomentNode({ placed, label, muted, selected, onOpen }: Props) {
  const { moment, x, size, lifted, lift, side } = placed
  const family = familyOf(moment.personIds[0])
  const style = {
    '--x': `${x}px`,
    '--r': `${size / 2}px`,
    '--lift': `${lift}px`,
    '--depth': ((size - MIN_ORB) / (MAX_ORB - MIN_ORB)).toFixed(2),
    '--shift': `${label.shift}px`,
  } as CSSProperties
  const cls = ['mnode', `mnode--${side}`, lifted && 'mnode--lifted', muted && 'is-muted', selected && 'is-selected', label.clipped && 'is-clipped']
    .filter(Boolean)
    .join(' ')
  return (
    <button
      type="button"
      className={cls}
      style={style}
      data-moment={moment.id}
      tabIndex={muted ? -1 : 0}
      aria-hidden={muted || undefined}
      aria-label={`${moment.title}, ${formatDate(moment.date)}`}
      aria-pressed={selected}
      onClick={(e) => onOpen(moment.id, e.currentTarget.querySelector('.mnode__orb'))}
    >
      {lifted && <span className="mnode__stem" />}
      <span className="mnode__orb">
        <Orb size={size} glow={tone(family, 2)} interactive lens={false} tracking={selected}>
          <SignatureFill seed={moment.id} family={family} kind="memory" />
        </Orb>
      </span>
      <span className="mnode__label">
        <span className="mnode__title">{moment.title}</span>
        <time className="mnode__date" dateTime={moment.date}>
          {formatDate(moment.date)}
        </time>
      </span>
    </button>
  )
}
