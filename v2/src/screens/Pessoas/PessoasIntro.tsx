import { data, personById, type MergeSuggestion } from '../../fixtures/index.ts'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { GraphFilters } from './GraphFilters'
import type { Filters } from './model'
import './PessoasIntro.css'

interface Props {
  filters: Filters
  onFilters: (f: Filters) => void
  visibleCount: number
  /** everyone but you, after accepted merges */
  total: number
  pendingMerges: MergeSuggestion[]
  onOpenMerge: (personId: string) => void
}

/** Left column: title, filters and anything waiting for the user's decision. */
export function PessoasIntro({ filters, onFilters, visibleCount, total, pendingMerges, onOpenMerge }: Props) {
  return (
    <aside className="pintro">
      <p className="t-label">
        {total} pessoas em {data.chats.length} conversas
      </p>
      <h1 className="t-display">Pessoas</h1>
      <GraphFilters filters={filters} onChange={onFilters} />
      <p className="pintro__count" aria-live="polite">
        {visibleCount < total && `${visibleCount} de ${total} pessoas`}
      </p>
      {pendingMerges.length > 0 && (
        <section className="pintro__review" aria-label="Para revisar">
          {pendingMerges.map((m) => {
            const [a, b] = m.personIds.map((id) => personById.get(id)!)
            return (
              <button key={m.id} type="button" className="pintro__merge" onClick={() => onOpenMerge(a.id)}>
                <span className="pintro__pair">
                  <PersonOrb personId={a.id} size={30} />
                  <PersonOrb personId={b.id} size={30} />
                </span>
                <span>
                  <strong>{b.name}</strong> pode ser {a.name}
                </span>
              </button>
            )
          })}
        </section>
      )}
    </aside>
  )
}
