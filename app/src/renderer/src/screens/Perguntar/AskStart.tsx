import { AskField } from './AskField'
import { AskVessel } from './AskVessel'
import { useSuggestedQuestions } from '../Inicio/useSuggestedQuestions'
import './AskStart.css'

// Shown while nothing is stored to build a question from: kinds of question, not claims about your data.
const examples = ['Quando combinamos a viagem?', 'O que eu disse sobre o aluguel em 2024?', 'Quantas vezes falamos de praia?']

/** No question yet: the field, kinds of question it answers, and the glass the answer will fill. */
export function AskStart({ onAsk }: { onAsk: (q: string) => void }) {
  const fromData = useSuggestedQuestions(5)
  const suggestions = fromData.length ? fromData : examples
  return (
    <div className="astart">
      <AskField onAsk={onAsk} autoFocus label="Sua pergunta" placeholder="O que você quer saber?" />
      <div className="astart__stage">
      <ul className="astart__list" aria-label="Sugestões">
        {suggestions.map((q) => (
          <li key={q}>
            <button
              type="button"
              className="astart__item"
              onClick={() => onAsk(q)}
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
      <AskVessel />
      </div>
    </div>
  )
}
