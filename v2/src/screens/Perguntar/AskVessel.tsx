import { useMemo, type CSSProperties } from 'react'
import { messageById } from '../../fixtures/index.ts'
import { LiquidOrb } from '../../components/Orb/LiquidOrb'
import { LiquidNeck } from '../../components/Orb/LiquidNeck'
import { PersonOrb, familyOf } from '../../components/PersonOrb/PersonOrb'
import { resolve, sourcesOf } from './answers'
import './AskVessel.css'

const BOX = { w: 600, h: 540 }
const C = { x: 300, y: 270, r: 170 }

/** Who wrote the messages that answer `q`, with how many each, most first. */
function sendersOf(q: string) {
  const tally = new Map<string, number>()
  for (const id of sourcesOf(resolve(q))) {
    const who = messageById.get(id)!.senderId
    tally.set(who, (tally.get(who) ?? 0) + 1)
  }
  return [...tally].sort((a, b) => b[1] - a[1])
}

/**
 * An empty glass waiting for a question. Pointing at a suggestion shows where
 * its answer would come from: the people whose messages answer it gather
 * around and their liquid runs into the glass, which fills with the colour of
 * whoever said most.
 */
export function AskVessel({ question }: { question?: string }) {
  const senders = useMemo(() => (question ? sendersOf(question) : []), [question])
  const placed = senders.map(([id, n], i) => {
    // spread around the glass, starting upper left, so no two sit on one side
    const a = ((-140 + (i * 360) / Math.max(senders.length, 3)) * Math.PI) / 180
    const r = 22 + Math.min(16, n * 5)
    const dist = C.r + 46 + r
    return { id, n, r, x: C.x + Math.cos(a) * dist, y: C.y + Math.sin(a) * dist }
  })
  const lead = senders[0]?.[0]
  return (
    <div className="avessel" aria-hidden>
      <div className="avessel__box" style={{ width: BOX.w, height: BOX.h }}>
        <svg className="avessel__necks" viewBox={`0 0 ${BOX.w} ${BOX.h}`} key={question}>
          {placed.map((p) => (
            <LiquidNeck key={p.id} id={`av-${p.id}`} a={p} b={C} fa={familyOf(p.id)} fb={familyOf(p.id)} width={4 + p.n * 1.5} alpha={0.85} />
          ))}
        </svg>
        <span className="avessel__glass" style={{ left: C.x, top: C.y }}>
          <LiquidOrb size={C.r * 2} level={lead ? 0.6 : 0.06} family={lead ? familyOf(lead) : 'noir'} running={Boolean(lead)} tracking />
        </span>
        {placed.map((p, i) => (
          <span
            key={`${question}-${p.id}`}
            className="avessel__who rm-fade"
            style={{ left: `${(p.x / BOX.w) * 100}%`, top: `${(p.y / BOX.h) * 100}%`, '--dx': `${C.x - p.x}px`, '--dy': `${C.y - p.y}px`, '--i': i } as CSSProperties}
          >
            <PersonOrb personId={p.id} size={p.r * 2} />
          </span>
        ))}
      </div>
    </div>
  )
}
