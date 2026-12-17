import type { MouseEvent } from 'react'
import { navigate } from '../../../router/useHashRoute'
import { useIpc } from '../../../data/useIpc'
import { sections, type SectionId } from '../sections'
import { SectionOrb } from './SectionOrb'
import './SettingsNav.css'

/** Section capsules in the left column, each with its orb and where it stands; each section is a URL (#/ajustes/<secao>). */
export function SettingsNav({ active }: { active: SectionId }) {
  const engine = useIpc('engine:status', []).data
  const go = (e: MouseEvent, id: string) => {
    e.preventDefault()
    navigate(`/ajustes/${id}`)
  }
  // the engine's state is what someone opening Ajustes most often comes to check
  const hintOf = (id: SectionId, hint: string) => (id === 'ia' && engine ? (engine.configured ? 'Gemini conectado' : 'Gemini sem chave') : hint)
  return (
    <nav className="aj-nav" aria-label="Seções de ajustes">
      <ul>
        {sections.map((s) => (
          <li key={s.id}>
            <a href={`#/ajustes/${s.id}`} aria-current={s.id === active ? 'page' : undefined} onClick={(e) => go(e, s.id)}>
              <SectionOrb id={s.id} size={34} />
              <span className="aj-nav__text">
                <span className="aj-nav__label">{s.label}</span>
                <span className="aj-nav__hint">{hintOf(s.id, s.hint)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
