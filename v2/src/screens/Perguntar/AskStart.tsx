import { AskField } from './AskField'
import './AskStart.css'

// Questions the conversations can answer.
const suggestions = [
  'Quando vence o contrato do apartamento?',
  'Qual é a receita de pão de queijo da minha mãe?',
  'Quantas vezes falamos de Tiradentes?',
  'O que o Thiago não pode comer?',
]

/** No question yet: the field, and questions the conversations can actually answer. */
export function AskStart({ onAsk }: { onAsk: (q: string) => void }) {
  return (
    <div className="astart">
      <AskField onAsk={onAsk} autoFocus label="Sua pergunta" placeholder="O que você quer saber?" />
      <ul className="astart__list" aria-label="Sugestões">
        {suggestions.map((q) => (
          <li key={q}>
            <button type="button" className="astart__item" onClick={() => onAsk(q)}>
              {q}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
