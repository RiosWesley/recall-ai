import type { ReactNode } from 'react'

/** A labelled block of the left column. */
export function SideBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="prc-side__block" aria-label={title}>
      <h2 className="t-label">{title}</h2>
      {children}
    </section>
  )
}
