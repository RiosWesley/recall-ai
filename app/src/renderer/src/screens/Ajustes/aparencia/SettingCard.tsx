import type { ReactNode } from 'react'
import './SettingCard.css'

interface Props {
  title: string
  hint?: string
  /** what the setting changes, shown above its control */
  preview?: ReactNode
  children: ReactNode
  /** spans the row, preview and control beside the text */
  wide?: boolean
}

/** One setting as a card: what it is, what it touches, and its control at the bottom. */
export function SettingCard({ title, hint, preview, children, wide }: Props) {
  return (
    <section className={`aj-card aj-set ${wide ? 'aj-set--wide' : ''}`} aria-label={title}>
      <div className="aj-set__text">
        <h3 className="aj-card__title">{title}</h3>
        {hint && <p className="aj-card__hint">{hint}</p>}
      </div>
      {preview && <div className="aj-set__preview">{preview}</div>}
      <div className="aj-set__control">{children}</div>
    </section>
  )
}
