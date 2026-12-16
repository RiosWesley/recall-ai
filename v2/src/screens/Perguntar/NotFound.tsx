import { Icon } from '../../components/Icon/Icon'
import type { Suggestion } from './answers'
import './NotFound.css'

/** The refusal: says plainly that nothing was found, invents nothing, and points somewhere useful. */
export function NotFound({ text, suggestions }: { text: string; suggestions: Suggestion[] }) {
  const [first, ...rest] = text.split(/(?<=\.)\s/)
  return (
    <div className="notfound">
      <p className="notfound__lead">{first}</p>
      {rest.length > 0 && <p className="notfound__why">{rest.join(' ')}</p>}
      {suggestions.length > 0 && (
        <ul className="notfound__try">
          {suggestions.map((s) => (
            <li key={s.href}>
              <a href={s.href} className="notfound__link">
                {s.label}
                <Icon name="chevronRight" size={16} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
