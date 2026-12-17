import { Icon } from '../../components/Icon/Icon'
import { navigate } from '../../router/useHashRoute'
import { BandSection } from './BandSection'
import './SuggestedQuestions.css'

/** The last questions you asked; each reopens its saved answer in Perguntar. */
export function SuggestedQuestions({ questions }: { questions: string[] }) {
  return (
    <BandSection title="Suas últimas perguntas">
      <ul className="brows">
        {questions.map((q) => (
          <li key={q}>
            <button type="button" className="brow squestions__item" title={q} onClick={() => navigate(`/perguntar?p=${encodeURIComponent(q)}`)}>
              <Icon name="ask" size={16} />
              <span className="brow__main">{q}</span>
            </button>
          </li>
        ))}
      </ul>
    </BandSection>
  )
}
