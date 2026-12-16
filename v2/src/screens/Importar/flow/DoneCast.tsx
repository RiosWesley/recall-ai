import type { CSSProperties } from 'react'
import { data, personById, USER_ID } from '../../../fixtures/index.ts'
import { PersonOrb, familyOf } from '../../../components/PersonOrb/PersonOrb'
import { LiquidNeck } from '../../../components/Orb/LiquidNeck'
import { neckAlpha, neckWidth } from '../../../components/Orb/neck'
import { firstName } from '../../../lib/format'
import { focus } from '../scenario'

const SPACING = 128
/** orb bottoms rest on this line (box units = px), names sit under it */
const FLOOR = 190
const H = 236

/** sender sizes follow how much each person wrote here, like the graph */
function cast() {
  const counts = new Map<string, number>()
  for (const m of data.messages) if (m.chatId === focus.id) counts.set(m.senderId, (counts.get(m.senderId) ?? 0) + 1)
  const max = Math.max(...counts.values())
  // the user sits in the middle; others alternate outward by volume
  const others = focus.memberIds.filter((id) => id !== USER_ID).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
  const row: string[] = [USER_ID]
  others.forEach((id, i) => (i % 2 ? row.push(id) : row.unshift(id)))
  const mid = (row.length - 1) / 2
  return row.map((id, i) => {
    const size = Math.round(52 + 60 * Math.sqrt((counts.get(id) ?? 0) / max))
    // a shallow arc: the middle sits lowest
    const lift = Math.round(((i - mid) / mid) ** 2 * -34)
    return {
      id,
      size,
      count: counts.get(id) ?? 0,
      x: SPACING / 2 + i * SPACING,
      y: FLOOR + lift - size / 2,
      from: Math.round((mid - i) * SPACING),
      delay: Math.abs(i - mid) * 30,
    }
  })
}

/**
 * The people of the conversation pour out of the middle and settle on an arc;
 * then liquid runs from you to each of them, as thick as what they wrote here.
 */
export function DoneCast() {
  const row = cast()
  const me = row.find((c) => c.id === USER_ID)!
  const w = row.length * SPACING
  return (
    <div className="imp-cast" style={{ width: w, height: H }}>
      <svg className="imp-cast__necks" viewBox={`0 0 ${w} ${H}`} aria-hidden>
        {row
          .filter((c) => c !== me && c.count > 0)
          .map((c) => (
            <LiquidNeck
              key={c.id}
              id={`imp-neck-${c.id}`}
              a={{ x: me.x, y: me.y, r: me.size / 2 }}
              b={{ x: c.x, y: c.y, r: c.size / 2 }}
              fa={familyOf(me.id)}
              fb={familyOf(c.id)}
              width={neckWidth(c.count / 2)}
              alpha={neckAlpha(c.count / 2)}
            />
          ))}
      </svg>
      <ul className="imp-cast__list" aria-label={`Pessoas de ${focus.name}`}>
        {row.map((c) => (
          <li
            key={c.id}
            className="imp-cast__who rm-fade"
            style={{ left: c.x, top: c.y, '--from': `${c.from}px`, '--delay': `${c.delay}ms` } as CSSProperties}
          >
            <PersonOrb personId={c.id} size={c.size} lens={c.size >= 80} />
            <span className="imp-cast__name">{c.id === USER_ID ? 'Você' : firstName(personById.get(c.id)!.name)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
