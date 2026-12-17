import type { ReactNode } from 'react'
import './BandSection.css'

interface Props {
  title: string
  /** a few quiet words beside the title: a period, a date */
  note?: string
  children: ReactNode
}

/** One column of the glass band under the hero: a title and its rows. The rows share the `.brow` look. */
export function BandSection({ title, note, children }: Props) {
  return (
    <section className="bsec" aria-label={title}>
      <header className="bsec__head">
        <h2 className="bsec__title">{title}</h2>
        {note && <span className="bsec__note">{note}</span>}
      </header>
      {children}
    </section>
  )
}
