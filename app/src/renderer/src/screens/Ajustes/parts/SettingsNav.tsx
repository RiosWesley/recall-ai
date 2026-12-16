import type { MouseEvent } from 'react'
import { navigate } from '../../../router/useHashRoute'
import { sections, type SectionId } from '../sections'
import './SettingsNav.css'

/** Section list in the left column; each section is a URL (#/ajustes/<secao>). */
export function SettingsNav({ active }: { active: SectionId }) {
  const go = (e: MouseEvent, id: string) => {
    e.preventDefault()
    navigate(`/ajustes/${id}`)
  }
  return (
    <nav className="aj-nav" aria-label="Seções de ajustes">
      <ul>
        {sections.map((s) => (
          <li key={s.id}>
            <a href={`#/ajustes/${s.id}`} aria-current={s.id === active ? 'page' : undefined} onClick={(e) => go(e, s.id)}>
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
