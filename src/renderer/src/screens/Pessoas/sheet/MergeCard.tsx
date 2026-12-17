import { useEffect, useRef, useState } from 'react'
import type { UiJoinSuggestion, UiPerson } from '../../../../../shared/api.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { chatsOf } from '../names'
import './MergeCard.css'
import { reducedMotion } from '../../../lib/appearance'

interface Props {
  /** the person whose sheet is open, and the one that may be them */
  a: UiPerson
  b: UiPerson
  reason: UiJoinSuggestion['reason']
  onJoin: () => void
  onDismiss: () => void
}

const MERGE_MS = 500 // --dur-delight

/**
 * "Same person?" review, shown only for a strong signal (same name or same number in
 * another chat). Accepting pulls the two orbs together until they coalesce, then joins.
 */
export function MergeCard({ a, b, reason, onJoin, onDismiss }: Props) {
  const [merging, setMerging] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const accept = () => {
    if (reducedMotion()) return onJoin()
    setMerging(true)
    timer.current = window.setTimeout(onJoin, MERGE_MS)
  }

  return (
    <section className={`merge ${merging ? 'is-merging' : ''}`} aria-label="Pode ser a mesma pessoa">
      <div className="merge__pair" aria-hidden>
        <span className="merge__a">
          <PersonOrb personId={a.id} size={52} />
        </span>
        <svg className="merge__bridge" viewBox="0 0 40 52">
          <path d="M0 14 Q20 24 40 14 L40 38 Q20 28 0 38 Z" />
        </svg>
        <span className="merge__b">
          <PersonOrb personId={b.id} size={52} />
        </span>
      </div>
      <div className="merge__body">
        <h3 className="merge__title">
          {b.name} em {chatsOf(b)}
        </h3>
        <p className="merge__conf">{reason === 'telefone' ? 'Mesmo número' : 'Mesmo nome'}</p>
        <div className="merge__actions">
          <button type="button" className="btn btn--primary" onClick={accept} disabled={merging}>
            Juntar
          </button>
          <button type="button" className="btn" onClick={onDismiss} disabled={merging}>
            São pessoas diferentes
          </button>
        </div>
      </div>
    </section>
  )
}

/** What was just decided, with the way back. */
export function DecisionNote({ text, onUndo }: { text: string; onUndo: () => void }) {
  return (
    <div className="merge merge--done" role="status">
      <p>{text}</p>
      <button type="button" className="spill" onClick={onUndo}>
        Desfazer
      </button>
    </div>
  )
}
