import type { ReactNode } from 'react'
import { SavedNote } from '../kit/SavedNote'
import { SectionOrb } from './SectionOrb'
import { sectionOf, type SectionId } from '../sections'
import './SettingsGroup.css'

interface HeroProps {
  id: SectionId
  /** big words: the state or the name of the thing */
  title: string
  /** the quiet "applied" note */
  note?: { text: string; n: number }
  children?: ReactNode
}

/** A section opens like the other screens do: its orb large, the section's name small, the state in big type. */
export function SectionHero({ id, title, note, children }: HeroProps) {
  return (
    <header className="aj-hero">
      <span className="aj-hero__orb">
        <SectionOrb id={id} size={168} tracking />
      </span>
      <div className="aj-hero__text">
        <p className="t-label">{sectionOf(id).label}</p>
        <h2 className="aj-hero__title">{title}</h2>
        {children}
        <SavedNote note={note} />
      </div>
    </header>
  )
}

/** A titled part of a section, with an optional control at the right of its title. */
export function Block({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`aj-block ${className}`}>
      <div className="aj-block__head">
        <h3 className="aj-block__title">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}
