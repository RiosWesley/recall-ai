import { memo, type CSSProperties, type PointerEvent } from 'react'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { plural } from '../../../lib/format'
import type { GraphNode as Model } from '../model'
import './GraphNode.css'

interface Props {
  node: Model
  isUser: boolean
  selected: boolean
  hovered: boolean
  /** surface-tension offset away from a hovered neighbour */
  yieldX: number
  yieldY: number
  onSelect: (id: string, orb: Element | null) => void
  onHover: (id: string | undefined) => void
  /** being dragged: follows the pointer with no transition */
  dragging?: boolean
  drag?: {
    onPointerDown: (id: string, e: PointerEvent<HTMLElement>) => void
    onPointerMove: (e: PointerEvent<HTMLElement>) => void
    onPointerUp: (e: PointerEvent<HTMLElement>) => void
    onPointerCancel: (e: PointerEvent<HTMLElement>) => void
  }
}

/**
 * One person: glass orb + flat label below. The orb renders at its full-data
 * size and scales (transform only) when filters change its weight. When the
 * person is open, the orb has flowed into the sheet and a socket stays here.
 */
export const GraphNode = memo(function GraphNode({ node, isUser, selected, hovered, yieldX, yieldY, onSelect, onHover, dragging, drag }: Props) {
  const { person, x, y, r, baseR, stats, muted } = node
  const style = {
    left: x,
    top: y,
    '--base': `${baseR}px`,
    '--r': `${r}px`,
    '--k': r / baseR,
    '--yx': `${yieldX}px`,
    '--yy': `${yieldY}px`,
  } as CSSProperties
  const label = isUser ? 'Você' : person.name
  const detail = isUser ? `${stats.sent} mensagens suas` : `${person.relation}, ${plural(stats.sent, 'mensagem', 'mensagens')}`
  const cls = ['gnode', muted && 'is-muted', selected && 'is-selected', hovered && 'is-hovered', dragging && 'is-dragging', isUser && 'gnode--user'].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      className={cls}
      style={style}
      data-node={person.id}
      aria-label={`${label}. ${detail}`}
      aria-pressed={selected}
      disabled={isUser}
      onClick={(e) => onSelect(person.id, e.currentTarget.querySelector('.gnode__scale'))}
      onPointerEnter={() => onHover(person.id)}
      onPointerLeave={() => onHover(undefined)}
      onFocus={() => onHover(person.id)}
      onBlur={() => onHover(undefined)}
      onPointerDown={drag && !isUser ? (e) => drag.onPointerDown(person.id, e) : undefined}
      onPointerMove={drag?.onPointerMove}
      onPointerUp={drag?.onPointerUp}
      onPointerCancel={drag?.onPointerCancel}
    >
      <span className="gnode__scale">
        {selected ? (
          <span className="gnode__socket" />
        ) : (
          <PersonOrb personId={person.id} size={Math.round(baseR * 2)} interactive={!isUser} lens={isUser} tracking={isUser} />
        )}
      </span>
      <span className="gnode__label">
        <span className="gnode__name">{label}</span>
        {!isUser && (r >= 34 || hovered || selected) && <span className="gnode__detail">{person.relation}</span>}
      </span>
    </button>
  )
})
