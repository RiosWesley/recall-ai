import { personById, type MergeSuggestion } from '../../fixtures/index.ts'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { navigate } from '../../router/useHashRoute'
import './PendingMerge.css'

/** One decision waiting for the user: two contacts that may be the same person. Opens Pessoas, where it is decided. */
export function PendingMerge({ merge }: { merge: MergeSuggestion }) {
  const [a, b] = merge.personIds.map((id) => personById.get(id)!)
  return (
    <section aria-label="Para revisar">
      <button
        type="button"
        className="pmerge"
        onClick={(e) => {
          setMorphOrigin(a.id, e.currentTarget.querySelector('.orb'))
          navigate(`/pessoas/${a.id}`)
        }}
      >
        <span className="pmerge__pair">
          <PersonOrb personId={a.id} size={36} />
          <PersonOrb personId={b.id} size={36} />
        </span>
        <span>
          <strong>{b.name}</strong> pode ser {a.name}
        </span>
      </button>
    </section>
  )
}
