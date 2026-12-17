import { Icon } from '../../components/Icon/Icon'
import { formatRelative, plural } from '../../lib/format'
import { useHistory, type Answer } from './answers'
import { RailScope } from './start/RailScope'
import './AskRail.css'

interface Props {
  /** the open question, if any */
  current: string
  onOpen: (question: string) => void
  onNew: () => void
}

const kindNote: Partial<Record<Answer['kind'], string>> = { 'nao-encontrei': 'Sem resposta', proximas: 'Sem resposta', contagem: 'Contagem' }

/** Left column: title and every question asked, saved between sessions. */
export function AskRail({ current, onOpen, onNew }: Props) {
  const history = useHistory()
  return (
    <aside className="arail">
      <p className="t-label">{plural(history.length, 'pergunta', 'perguntas')}</p>
      <h1 className="t-display">Perguntar</h1>
      <p className="t-purpose">Lê as conversas por você e responde, mostrando de onde tirou.</p>
      <button type="button" className="btn arail__new" onClick={onNew} disabled={!current}>
        <Icon name="plus" size={16} /> Nova pergunta
      </button>
      {history.length === 0 ? (
        <div className="arail__history">
          <RailScope />
        </div>
      ) : (
        <nav className="arail__history" aria-label="Perguntas feitas">
          <ul>
            {history.map((a) => {
              const selected = current === a.question
              return (
                <li key={a.question}>
                  <button type="button" className={`arail__item ${selected ? 'is-selected' : ''}`} aria-current={selected || undefined} onClick={() => onOpen(a.question)}>
                    <span className="arail__q">{a.question}</span>
                    <span className="arail__meta">
                      {formatRelative(a.askedAt)}
                      {kindNote[a.kind] && <span> · {kindNote[a.kind]}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      )}
    </aside>
  )
}
