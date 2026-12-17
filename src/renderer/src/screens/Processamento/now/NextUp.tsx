import type { UiJob } from '../../../../../shared/api.ts'
import { kinds } from '../queue'
import './NextUp.css'

/** What runs after the job in focus, in order. */
export function NextUp({ items }: { items: UiJob[] }) {
  if (!items.length) return null
  return (
    <div className="prc-next">
      <div className="prc-next__head">
        <h3>Depois desta</h3>
      </div>
      <ol className="prc-next__list">
        {items.slice(0, 8).map((j) => (
          <li key={j.id}>
            <span className="prc-next__what">
              {kinds[j.kind].label} {j.chatName && <span>em {j.chatName}</span>}
            </span>
          </li>
        ))}
        {items.length > 8 && (
          <li>
            <span className="prc-next__what">e mais {items.length - 8}</span>
          </li>
        )}
      </ol>
    </div>
  )
}
