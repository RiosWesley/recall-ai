import { chatById } from '../../../fixtures/index.ts'
import { plural } from '../../../lib/format'
import { eta, globalJob, GLOBAL_MIN, kinds, minutesLeft, type Work } from '../queue'
import './NextUp.css'

/** What runs after the job in focus, in order, with the time each one should take. */
export function NextUp({ items, paused, nowMinutes }: { items: Work[]; paused: boolean; nowMinutes: number }) {
  const total = nowMinutes + items.reduce((s, w) => s + minutesLeft(w), 0) + GLOBAL_MIN
  return (
    <div className="prc-next">
      <div className="prc-next__head">
        <h3>Depois desta</h3>
        {!paused && <span className="rk-num">tudo pronto em {eta(total)}</span>}
      </div>
      <ol className="prc-next__list">
        {items.map((w) => (
          <li key={w.key}>
            <span className="prc-next__what">
              {kinds[w.kind].label} <span>em {chatById.get(w.chatId)!.name}</span>
            </span>
            <span className="prc-next__size rk-num">
              {plural(w.total - w.done, kinds[w.kind].unit[0], kinds[w.kind].unit[1])} · {eta(minutesLeft(w))}
            </span>
          </li>
        ))}
        <li>
          <span className="prc-next__what">{globalJob.label}</span>
          <span className="prc-next__size rk-num">todas as conversas · {eta(GLOBAL_MIN)}</span>
        </li>
      </ol>
    </div>
  )
}
