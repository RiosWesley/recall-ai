import { useRef, useState } from 'react'
import { personById, type MergeSuggestion } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { EvidenceToggle } from './EvidenceToggle'
import { firstName } from '../../../lib/format'
import './MergeCard.css'

export type MergeDecision = 'aceita' | 'recusada' | undefined

interface Props {
  merge: MergeSuggestion
  decision: MergeDecision
  onDecide: (d: MergeDecision) => void
}

const MERGE_MS = 500 // --dur-delight

/**
 * "Same person?" review. Accepting pulls the two orbs together until they
 * coalesce (the one liquid merge in the app), then the graph re-derives.
 */
export function MergeCard({ merge, decision, onDecide }: Props) {
  const [merging, setMerging] = useState(false)
  const timer = useRef<number>(undefined)
  const [a, b] = merge.personIds.map((id) => personById.get(id)!)
  const strong = merge.confidence >= 0.5
  const pct = Math.round(merge.confidence * 100)

  const accept = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onDecide('aceita')
    setMerging(true)
    timer.current = window.setTimeout(() => {
      setMerging(false)
      onDecide('aceita')
    }, MERGE_MS)
  }

  if (decision) {
    return (
      <div className="merge merge--done" role="status">
        <p>
          {decision === 'aceita'
            ? `As mensagens de ${b.name} agora contam como ${a.name}`
            : `${a.name} e ${b.name} continuam como pessoas diferentes`}
        </p>
        <button type="button" className="merge__link" onClick={() => onDecide(undefined)}>
          Desfazer
        </button>
      </div>
    )
  }

  return (
    <section className={`merge ${strong ? '' : 'merge--weak'} ${merging ? 'is-merging' : ''}`} aria-label="Sugestão de pessoa repetida">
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
          {strong ? `${b.name} pode ser ${firstName(a.name)}` : `${a.name} e ${b.name} provavelmente são pessoas diferentes`}
        </h3>
        <p className="merge__conf">{strong ? `${pct}% de chance` : `${pct}% de chance de ser a mesma pessoa`}</p>
        <ul className="merge__reasons">
          {merge.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <EvidenceToggle messageIds={merge.evidenceMessageIds} color="var(--accent)" />
        <div className="merge__actions">
          <button type="button" className="btn btn--primary" onClick={accept} disabled={merging}>
            Juntar {firstName(a.name)} e {firstName(b.name)}
          </button>
          <button type="button" className="btn" onClick={() => onDecide('recusada')} disabled={merging}>
            São pessoas diferentes
          </button>
        </div>
      </div>
    </section>
  )
}
