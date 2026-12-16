import type { ReactNode } from 'react'
import { SavedNote } from '../kit/SavedNote'
import './SettingsGroup.css'

/** Section heading with the quiet "applied" note. */
export function SectionHead({ title, note }: { title: string; note?: { text: string; n: number } }) {
  return (
    <header className="aj-head">
      <h2 className="aj-head__title">{title}</h2>
      <SavedNote note={note} />
    </header>
  )
}

/** A sheet of rows, titled when there is more than one. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="aj-group">
      {title && <h3 className="aj-group__title">{title}</h3>}
      <div className="aj-group__sheet">{children}</div>
    </section>
  )
}

/** One setting: what it is on the left, the control on the right. */
export function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="aj-row">
      <div className="aj-row__text">
        <div className="aj-row__label">{label}</div>
        {hint && <div className="aj-row__hint">{hint}</div>}
      </div>
      {children && <div className="aj-row__control">{children}</div>}
    </div>
  )
}
