import type { UiPerson } from '../../../../shared/api.ts'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { navigate } from '../../router/useHashRoute'
import { SuggestionText } from '../Pessoas/names'
import './PendingMerge.css'

/** One decision waiting for the user: two names that may be the same person. Opens Pessoas, where it is decided. */
export function PendingMerge({ a, b, more }: { a: UiPerson; b: UiPerson; more: number }) {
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
        <SuggestionText a={a} b={b} more={more} />
      </button>
    </section>
  )
}
