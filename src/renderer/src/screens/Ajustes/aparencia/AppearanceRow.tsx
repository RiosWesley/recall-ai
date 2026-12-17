import type { ReactNode } from 'react'

/** One setting of Aparência: what it is and what it does now on the left, its control on the right. */
export function AppearanceRow({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="aj-look__row">
      <div className="aj-look__text">
        <h3 className="aj-look__title">{title}</h3>
        <p className="aj-card__hint">{hint}</p>
      </div>
      <div className="aj-look__control">{children}</div>
    </div>
  )
}
