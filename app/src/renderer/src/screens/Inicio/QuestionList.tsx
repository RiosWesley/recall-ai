import { Icon } from '../../components/Icon/Icon'
import { HomeSection } from './HomeSection'
import './QuestionList.css'

/** Questions one click away: the ones you asked (their answers are saved), then ones the stored data suggests. */
export function QuestionList({ questions }: { questions: string[] }) {
  if (!questions.length) return null
  return (
    <HomeSection title="Perguntas" link={{ href: '#/perguntar', label: 'Perguntar' }}>
      <ul className="hrows">
        {questions.map((q) => (
          <li key={q}>
            <a className="hrow qrow" href={`#/perguntar?p=${encodeURIComponent(q)}`} title={q}>
              <Icon name="ask" size={16} />
              <span>{q}</span>
            </a>
          </li>
        ))}
      </ul>
    </HomeSection>
  )
}
