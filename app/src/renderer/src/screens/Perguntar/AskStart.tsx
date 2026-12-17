import { useState } from 'react'
import { today } from '../../data/directory'
import { AskField } from './AskField'
import { AskVessel } from './AskVessel'
import { useAskSuggestions } from './useAskSuggestions'
import { isEmpty } from './suggestions'
import { SuggestionGroups } from './start/SuggestionGroups'
import { AskWays } from './start/AskWays'
import './AskStart.css'

// Shown while nothing is stored to build a question from: kinds of question, not claims about your data.
const examples = ['Quando combinamos a viagem?', 'O que eu disse sobre o aluguel em 2024?', 'Quantas vezes falamos de praia?']

/** No question yet: the field, questions built from what is stored, the glass the answer will fill and the phrasings it understands. */
export function AskStart({ onAsk }: { onAsk: (q: string) => void }) {
  const { suggestions, ready } = useAskSuggestions()
  const [draft, setDraft] = useState({ text: '', n: 0 })
  const year = Number((today || new Date().toISOString()).slice(0, 4))
  return (
    <div className="astart">
      <AskField key={draft.n} initial={draft.text} onAsk={onAsk} autoFocus label="Sua pergunta" placeholder="Faça uma pergunta inteira, como faria a alguém" />
      <div className="astart__stage">
        {!ready ? (
          <div />
        ) : isEmpty(suggestions) ? (
          <ul className="astart__list" aria-label="Sugestões">
            {examples.map((q) => (
              <li key={q}>
                <button type="button" className="astart__item" onClick={() => onAsk(q)}>
                  {q}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <SuggestionGroups suggestions={suggestions} onAsk={onAsk} />
        )}
        <div className="astart__side">
          <AskVessel />
          <AskWays year={year} onFill={(text) => setDraft((d) => ({ text, n: d.n + 1 }))} />
        </div>
      </div>
    </div>
  )
}
