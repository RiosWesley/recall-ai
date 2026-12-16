import { Icon } from '../../components/Icon/Icon'
import { navigate } from '../../router/useHashRoute'
import './SuggestedQuestions.css'

/** The last questions you asked; each reopens its saved answer in Perguntar. */
export function SuggestedQuestions({ questions }: { questions: string[] }) {
  return (
    <section aria-label="Suas últimas perguntas">
      <ul className="squestions">
        {questions.map((q) => (
          <li key={q}>
            <button type="button" className="squestions__item" onClick={() => navigate(`/perguntar?p=${encodeURIComponent(q)}`)}>
              <Icon name="ask" size={16} />
              <span>{q}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
