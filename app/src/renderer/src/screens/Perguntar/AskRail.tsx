import { Icon } from '../../components/Icon/Icon'
import { formatRelative, plural } from '../../lib/format'
import { useHistory, type Answer } from './answers'
import './AskRail.css'

interface Props {
  /** the open question, if any */
  current: string
  onOpen: (question: string) => void
  onNew: () => void
}

const kindNote: Partial<Record<Answer['kind'], string>> = { 'nao-encontrei': 'Sem resposta', proximas: 'Sem resposta', contagem: 'Contagem' }

/** Left column: title and the questions asked in this session. */
export function AskRail({ current, onOpen, onNew }: Props) {
  const history = useHistory()
  return (
    <aside className="arail">
      <p className="t-label">{plural(history.length, 'pergunta nesta sessão', 'perguntas nesta sessão')}</p>
      <h1 className="t-display">Perguntar</h1>
      <button type="button" className="btn arail__new" onClick={onNew} disabled={!current}>
        <Icon name="plus" size={16} /> Nova pergunta
      </button>
      <nav className="arail__history" aria-label="Perguntas desta sessão">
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
    </aside>
  )
}
