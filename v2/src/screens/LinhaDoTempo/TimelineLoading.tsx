import type { CSSProperties } from 'react'
import { data } from '../../fixtures/index.ts'
import { Orb } from '../../components/Orb/Orb'
import './TimelineLoading.css'

const ghosts = [
  { left: '12%', size: 56 },
  { left: '27%', size: 72 },
  { left: '44%', size: 48 },
  { left: '58%', size: 64 },
  { left: '76%', size: 52 },
  { left: '90%', size: 68 },
]

/** First build of the axis: clear glass waiting on a line, and what is being read. */
export function TimelineLoading() {
  return (
    <div className="tlload" role="status">
      <div className="tlload__line" aria-hidden>
        {ghosts.map((g, i) => (
          <span key={i} className="tlload__ghost" style={{ left: g.left, '--i': i } as CSSProperties}>
            <Orb size={g.size} intensity="clear" lens={false} />
          </span>
        ))}
      </div>
      <p className="tlload__text">Montando a linha do tempo a partir de {data.messages.length} mensagens</p>
    </div>
  )
}
