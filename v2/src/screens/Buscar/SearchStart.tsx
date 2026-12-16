import { data } from '../../fixtures/index.ts'
import { Icon } from '../../components/Icon/Icon'
import { formatRelative, plural } from '../../lib/format'
import { search } from './search/engine'
import { exampleSearches, recentSearches } from './search/examples'
import { PeopleField } from './PeopleField'
import './SearchStart.css'

const counted = (q: string) => search(q, {})
const recent = recentSearches.map((r) => ({ ...r, count: counted(r.q).hitCount }))
const examples = exampleSearches.map((q) => ({ q, ...counted(q).byVia }))
const indexing = data.jobs.find((j) => j.kind === 'embeddings' && j.status === 'em-andamento')

interface Props {
  onPick: (q: string) => void
  person?: string
  onPerson: (id: string | undefined) => void
}

/** Before typing: the people to search among, recent searches, and examples that show what meaning search finds. */
export function SearchStart({ onPick, person, onPerson }: Props) {
  return (
    <div className="sstart">
      <PeopleField value={person} onChange={onPerson} />
      <div className="sstart__side">
      <section aria-labelledby="sstart-recent">
        <h2 id="sstart-recent" className="sstart__title">
          Buscas recentes
        </h2>
        <ul className="sstart__recent">
          {recent.map((r) => (
            <li key={r.q}>
              <button type="button" className="sstart__row" onClick={() => onPick(r.q)}>
                <Icon name="search" size={16} />
                <span className="sstart__q">{r.q}</span>
                <span className="sstart__aside">
                  {plural(r.count, 'mensagem', 'mensagens')} · {formatRelative(r.at)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="sstart-ex">
        <h2 id="sstart-ex" className="sstart__title">
          Busque pelo assunto
        </h2>
        <ul className="sstart__examples">
          {examples.map((e) => (
            <li key={e.q}>
              <button type="button" className="sstart__example" onClick={() => onPick(e.q)}>
                <span className="sstart__exq">“{e.q}”</span>
                <span className="sstart__counts">
                  {e.palavras} pelas palavras · {e.significado} pelo significado
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      </div>
      {indexing && (
        <p className="sstart__foot">
          {indexing.label.replace('Indexando ', '')} ainda não entra na busca pelo significado ({Math.round(indexing.progress * 100)}%)
        </p>
      )}
    </div>
  )
}
