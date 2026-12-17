import { navigate } from '../../router/useHashRoute'
import './QuestionChips.css'

/** Questions one click away: each opens in Perguntar, where the answer comes with its messages. */
export function QuestionChips({ label, questions }: { label: string; questions: string[] }) {
  if (!questions.length) return null
  return (
    <div className="qchips">
      <p className="t-label">{label}</p>
      <ul>
        {questions.map((q) => (
          <li key={q}>
            <button type="button" className="qchips__item" title={q} onClick={() => navigate(`/perguntar?p=${encodeURIComponent(q)}`)}>
              {q}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
