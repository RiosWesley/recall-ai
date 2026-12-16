import { messageById, personById, USER_ID } from '../../fixtures/index.ts'
import { formatDate } from '../../lib/format'
import type { Segment } from './answers'
import './AnswerText.css'

interface Props {
  segments: Segment[]
  /** message id -> citation number */
  numberOf: Map<string, number>
  /** 0..1 of the text revealed (streaming) */
  progress: number
  /** citation numbers lit by hover anywhere on the screen */
  hot: number[]
  cited?: number
  onHot: (nums: number[]) => void
  onCite: (n: number) => void
}

const describe = (id: string, n: number) => {
  const m = messageById.get(id)!
  const who = m.senderId === USER_ID ? 'você' : personById.get(m.senderId)?.name
  return `Fonte ${n}: mensagem de ${who}, ${formatDate(m.at)}`
}

/**
 * The answer, clause by clause. Each clause carries its citation numbers; hovering a
 * clause lights its sources, and a number opens its source. While streaming, the
 * unrevealed text keeps its space (transparent) so nothing below moves.
 */
export function AnswerText({ segments, numberOf, progress, hot, cited, onHot, onCite }: Props) {
  const total = segments.reduce((n, s) => n + s.text.length, 0)
  let budget = Math.round(total * progress)
  return (
    <p className="atext" onMouseLeave={() => onHot([])}>
      {segments.map((s, i) => {
        const shown = Math.max(0, Math.min(s.text.length, budget))
        budget -= s.text.length
        const done = shown === s.text.length
        // the last word holds its numbers, so a citation never wraps alone
        const cut = s.text.search(/\S+\s*$/)
        const head = s.text.slice(0, cut)
        const tail = s.text.slice(cut)
        const headShown = Math.min(shown, cut)
        const tailShown = Math.max(0, shown - cut)
        const nums = s.cites.map((id) => numberOf.get(id)!)
        const lit = nums.some((n) => hot.includes(n) || n === cited)
        return (
          <span key={i} className={`atext__seg ${lit ? 'is-lit' : ''}`} onMouseEnter={() => onHot(nums)}>
            {head.slice(0, headShown)}
            {headShown < head.length && <span className="atext__rest">{head.slice(headShown)}</span>}
            <span className="atext__tail">
              {tail.slice(0, tailShown)}
              {tailShown < tail.length && <span className="atext__rest">{tail.slice(tailShown)}</span>}
              <span className={`atext__cites ${done ? '' : 'is-pending'}`}>
                {s.cites.map((id) => {
                  const n = numberOf.get(id)!
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`cite ${n === cited ? 'is-open' : ''}`}
                      aria-label={describe(id, n)}
                      aria-controls={`fonte-${n}`}
                      tabIndex={done ? 0 : -1}
                      onFocus={() => onHot([n])}
                      onBlur={() => onHot([])}
                      onClick={() => onCite(n)}
                    >
                      {n}
                    </button>
                  )
                })}
              </span>
            </span>
          </span>
        )
      })}
    </p>
  )
}
