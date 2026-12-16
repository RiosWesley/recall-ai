import type { UiJoinSuggestion, UiPerson } from '../../../../shared/api.ts'
import { chats } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { GraphFilters } from './GraphFilters'
import { SuggestionText } from './names'
import type { Filters } from './model'
import './PessoasIntro.css'

interface Props {
  filters: Filters
  onFilters: (f: Filters) => void
  visibleCount: number
  /** people on the map (the most present ones) */
  drawnCount: number
  /** everyone but you */
  total: number
  suggestions: UiJoinSuggestion[]
  people: Map<string, UiPerson>
  onOpenPerson: (personId: string) => void
  error: string | null
}

/** Left column: title, filters and the joins waiting for the user's decision. */
export function PessoasIntro({ filters, onFilters, visibleCount, drawnCount, total, suggestions, people, onOpenPerson, error }: Props) {
  return (
    <aside className="pintro">
      <p className="t-label">
        {total} pessoas em {chats.length} conversas
      </p>
      <h1 className="t-display">Pessoas</h1>
      <GraphFilters filters={filters} onChange={onFilters} />
      <p className="pintro__count" aria-live="polite">
        {drawnCount < total ? `${visibleCount} das ${drawnCount} que mais escrevem` : visibleCount < drawnCount ? `${visibleCount} de ${drawnCount} pessoas` : ''}
      </p>
      {error && (
        <p className="pintro__count" role="alert">
          {error}
        </p>
      )}
      {suggestions.length > 0 && (
        <section className="pintro__review" aria-label="Para revisar">
          {suggestions.map((s) => {
            const a = people.get(s.keep)
            const b = people.get(s.join)
            if (!a || !b) return null
            return (
              <button key={`${s.keep}|${s.join}`} type="button" className="pintro__merge" onClick={() => onOpenPerson(a.id)}>
                <span className="pintro__pair">
                  <PersonOrb personId={a.id} size={30} />
                  <PersonOrb personId={b.id} size={30} />
                </span>
                <SuggestionText a={a} b={b} />
              </button>
            )
          })}
        </section>
      )}
    </aside>
  )
}
