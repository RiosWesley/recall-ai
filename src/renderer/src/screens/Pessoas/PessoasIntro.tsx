import type { UiJoinSuggestion, UiMentioned, UiPerson } from '../../../../shared/api.ts'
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
  mentioned: UiMentioned[]
  /** mentioned names worth a question (Quem é quem) */
  questions: number
  reviewing: boolean
  onReview: () => void
  selectedId?: string
  onOpenPerson: (personId: string) => void
  error: string | null
}

/** Left column: title, filters, the joins waiting for the user's decision and the people only talked about. */
export function PessoasIntro({ filters, onFilters, visibleCount, drawnCount, total, suggestions, people, mentioned, questions, reviewing, onReview, selectedId, onOpenPerson, error }: Props) {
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
        <section className="pintro__review" aria-labelledby="pintro-review">
          <h2 id="pintro-review" className="t-label">
            Pode ser a mesma pessoa
          </h2>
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
      {questions > 0 && (
        <section className="pintro__review" aria-labelledby="pintro-who">
          <h2 id="pintro-who" className="t-label">
            Quem é quem
          </h2>
          <button type="button" className="pintro__merge" aria-current={reviewing} onClick={onReview}>
            <span className="pintro__tally">{questions}</span>
            <span>{questions === 1 ? 'Um nome citado pode ser alguém das suas conversas' : `${questions} nomes citados podem ser alguém das suas conversas`}</span>
          </button>
        </section>
      )}
      {mentioned.length > 0 && (
        <section className="pintro__review" aria-labelledby="pintro-mentioned">
          <h2 id="pintro-mentioned" className="t-label">
            Citadas nas conversas
          </h2>
          <ul className="pintro__mentioned">
            {mentioned.map((m) => (
              <li key={m.id}>
                <button type="button" className="pintro__merge" aria-current={m.id === selectedId} onClick={() => onOpenPerson(m.id)}>
                  <PersonOrb personId={m.id} size={24} />
                  <span>
                    <strong>{m.name}</strong> · {m.facts}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  )
}
