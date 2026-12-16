import { formatMonth } from '../../lib/format'
import type { Order, Passage } from './search/engine'
import { ResultCard } from './ResultCard'
import './ResultList.css'

interface Props {
  passages: Passage[]
  terms: string[]
  /** the search the passages answer, for marking a right answer */
  question: string
  order: Order
  active: number
  onHover: (i: number) => void
}

/** Results as a listbox driven from the field; by date they fall under month headings. */
export function ResultList({ passages, terms, question, order, active, onHover }: Props) {
  const groups = order === 'data' ? [...Map.groupBy(passages, (p) => p.at.slice(0, 7))] : [['', passages] as const]
  let n = -1
  return (
    <div className="rlist" id="buscar-resultados" role="listbox" aria-label="Mensagens encontradas">
      {groups.map(([month, list]) => (
        <div key={month || 'todas'} className="rlist__group" role="group" aria-label={month ? formatMonth(`${month}-01`) : undefined}>
          {month && <h2 className="rlist__month">{formatMonth(`${month}-01`)}</h2>}
          {list.map((p) => {
            n++
            const i = n
            return <ResultCard key={p.key} passage={p} terms={terms} question={question} active={i === active} onHover={() => onHover(i)} />
          })}
        </div>
      ))}
    </div>
  )
}
