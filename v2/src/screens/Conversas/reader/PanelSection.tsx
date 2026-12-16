import type { ReactNode } from 'react'
import './PanelSection.css'

/** A titled block in the side panel. Only rendered when it has content. */
export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="psec">
      <h3>{title}</h3>
      {children}
    </section>
  )
}
