import { useState } from 'react'
import { AskField } from './AskField'
import { AskVessel } from './AskVessel'
import './AskStart.css'

// Questions the conversations can answer.
const suggestions = [
  'Quando vence o contrato do apartamento?',
  'Qual é a receita de pão de queijo da minha mãe?',
  'Quantas vezes falamos de Tiradentes?',
  'O que o Thiago não pode comer?',
]

/** No question yet: the field, questions the conversations can actually answer, and the glass their answers would fill. */
export function AskStart({ onAsk }: { onAsk: (q: string) => void }) {
  const [pointed, setPointed] = useState<string>()
  return (
    <div className="astart">
      <AskField onAsk={onAsk} autoFocus label="Sua pergunta" placeholder="O que você quer saber?" />
      <div className="astart__stage">
      <ul className="astart__list" aria-label="Sugestões" onPointerLeave={() => setPointed(undefined)}>
        {suggestions.map((q) => (
          <li key={q}>
            <button
              type="button"
              className="astart__item"
              onClick={() => onAsk(q)}
              onPointerEnter={() => setPointed(q)}
              onFocus={() => setPointed(q)}
              onBlur={() => setPointed(undefined)}
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
      <AskVessel question={pointed} />
      </div>
    </div>
  )
}
