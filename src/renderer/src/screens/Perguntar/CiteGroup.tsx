import './CiteGroup.css'

interface Props {
  /** citation numbers of one clause, in order */
  nums: number[]
  /** the citation whose source is open */
  cited?: number
  /** the clause is fully written; before that its numbers are held back */
  done: boolean
  describe: (n: number) => string
  onHot: (nums: number[]) => void
  onCite: (n: number) => void
}

/**
 * The sources of one clause. Several of them would break the line of text into a row of chips, so
 * only one shows, with "+2" beside it; the others open over the text on hover or focus, without
 * moving a word. The one shown is the open source when it belongs here, else the first.
 */
export function CiteGroup({ nums, cited, done, describe, onHot, onCite }: Props) {
  const shown = cited !== undefined && nums.includes(cited) ? cited : nums[0]
  const rest = nums.filter((n) => n !== shown)
  const cite = (n: number) => (
    <button
      key={n}
      type="button"
      className={`cite ${n === cited ? 'is-open' : ''}`}
      aria-label={describe(n)}
      aria-controls={`fonte-${n}`}
      tabIndex={done ? 0 : -1}
      onFocus={() => onHot([n])}
      onBlur={() => onHot([])}
      onClick={() => onCite(n)}
    >
      {n}
    </button>
  )
  return (
    <span className={`atext__cites cgroup ${done ? '' : 'is-pending'}`}>
      {cite(shown)}
      {rest.length > 0 && (
        <>
          <span className="cgroup__more" aria-hidden>
            +{rest.length}
          </span>
          <span className="cgroup__rest">{rest.map(cite)}</span>
        </>
      )}
    </span>
  )
}
