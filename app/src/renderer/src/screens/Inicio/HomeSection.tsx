import { useId, type ReactNode } from 'react'
import './HomeSection.css'

interface Props {
  title: string
  /** a short line beside the title: a count, a period */
  note?: string
  /** where the whole of this lives */
  link?: { href: string; label: string }
  className?: string
  children: ReactNode
}

/** One block of Início: a paper card with a real heading and, when there is more elsewhere, the way there. */
export function HomeSection({ title, note, link, className = '', children }: Props) {
  const id = useId()
  return (
    <section className={`hsec ${className}`} aria-labelledby={id}>
      <header className="hsec__head">
        <h2 id={id} className="hsec__title">
          {title}
        </h2>
        {note && <span className="hsec__note">{note}</span>}
        {link && (
          <a className="hsec__link" href={link.href}>
            {link.label}
          </a>
        )}
      </header>
      {children}
    </section>
  )
}
