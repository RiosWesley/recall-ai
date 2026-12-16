import { Icon } from '../../components/Icon/Icon'
import { formatRelative, plural } from '../../lib/format'
import { history, type Answer } from './answers'
import './AskRail.css'

interface Props {
  current?: Answer
  onOpen: (id: string) => void
  onNew: () => void
}

const kindNote: Partial<Record<Answer['kind'], string>> = { 'nao-encontrei': 'Sem resposta', contagem: 'Contagem' }

/** Left column: title and every question asked so far. */
export function AskRail({ current, onOpen, onNew }: Props) {
  return (
    <aside className="arail">
      <p className="t-label">{plural(history.length, 'pergunta feita', 'perguntas feitas')}</p>
      <h1 className="t-display">Perguntar</h1>
      <button type="button" className="btn arail__new" onClick={onNew} disabled={!current}>
        <Icon name="plus" size={16} /> Nova pergunta
      </button>
      <nav className="arail__history" aria-label="Perguntas anteriores">
        <ul>
          {history.map((a) => {
            const selected = current?.id === a.id
            return (
              <li key={a.id}>
                <button type="button" className={`arail__item ${selected ? 'is-selected' : ''}`} aria-current={selected || undefined} onClick={() => onOpen(a.id!)}>
                  <span className="arail__q">{a.question}</span>
                  <span className="arail__meta">
                    {a.askedAt && formatRelative(a.askedAt)}
                    {kindNote[a.kind] && <span> · {kindNote[a.kind]}</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
