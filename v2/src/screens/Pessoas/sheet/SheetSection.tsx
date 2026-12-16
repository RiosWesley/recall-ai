import type { ReactNode } from 'react'
import './SheetSection.css'

/** A titled block in the person sheet. Only rendered when it has content. */
export function SheetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ssection">
      <h3 className="ssection__title">{title}</h3>
      {children}
    </section>
  )
}
