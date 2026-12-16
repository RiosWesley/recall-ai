import { Icon } from '../../components/Icon/Icon'
import { navigate } from '../../router/useHashRoute'
import './SuggestedQuestions.css'

/** A few questions the conversations can answer; each jumps straight to Perguntar. */
export function SuggestedQuestions({ questions }: { questions: string[] }) {
  return (
    <section aria-label="Pergunte às suas conversas">
      <ul className="squestions">
        {questions.map((q) => (
          <li key={q}>
            <button type="button" className="squestions__item" onClick={() => navigate(`/perguntar?q=${encodeURIComponent(q)}`)}>
              <Icon name="ask" size={16} />
              <span>{q}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
