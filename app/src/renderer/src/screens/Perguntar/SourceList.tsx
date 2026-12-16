import { useEffect } from 'react'
import { SourceCard } from './SourceCard'
import './SourceList.css'

interface Props {
  ids: string[]
  title: string
  /** the question the sources were found for */
  question: string
  hot: number[]
  cited?: number
  /** sources are landing while the answer is read */
  arriving: boolean
  onHot: (nums: number[]) => void
}

/** The numbered sources, in citation order. Opening one scrolls it into view (instantly). */
export function SourceList({ ids, title, question, hot, cited, arriving, onHot }: Props) {
  useEffect(() => {
    if (cited) document.getElementById(`fonte-${cited}`)?.scrollIntoView({ block: 'nearest' })
  }, [cited])
  return (
    <section className="slist-src" aria-label={title}>
      <h3 className="slist-src__title">{title}</h3>
      <ol className="slist-src__list">
        {ids.map((id, i) => (
          <SourceCard
            key={id}
            n={i + 1}
            id={id}
            question={question}
            hot={hot.includes(i + 1)}
            open={cited === i + 1}
            slot={arriving ? i : undefined}
            onHot={(on) => onHot(on ? [i + 1] : [])}
          />
        ))}
      </ol>
    </section>
  )
}
