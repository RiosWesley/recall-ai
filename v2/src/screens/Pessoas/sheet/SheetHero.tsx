import type { CSSProperties, Ref } from 'react'
import type { Person } from '../../../fixtures/index.ts'
import { PersonOrb, familyOf } from '../../../components/PersonOrb/PersonOrb'
import { tone } from '../../../components/Orb/families'
import { makeSignature } from '../../../components/Orb/signature'
import { Icon } from '../../../components/Icon/Icon'
import { circleLabels } from '../../../fixtures/index.ts'
import './SheetHero.css'

/**
 * The view's one atmospheric moment: a silk field in the person's family.
 * No text sits on it; the orb (morphed in from the graph) rests on its lower edge.
 */
interface Props {
  person: Person
  onClose: () => void
  orbRef: Ref<HTMLDivElement>
  /** focused when the sheet opens, so keyboard and screen readers land on the name */
  headingRef: Ref<HTMLHeadingElement>
}

export function SheetHero({ person, onClose, orbRef, headingRef }: Props) {
  const f = familyOf(person.id)
  const circle = circleLabels[person.circle].toLowerCase()
  // "Amigo da faculdade" already names the circle
  const rel = person.relation.toLowerCase().includes(circle) ? person.relation : `${person.relation}, ${circle}`
  const s = makeSignature(`${person.id}-field`)
  const field = {
    background: `linear-gradient(${150 + (s.angle % 30)}deg, ${tone(f, 2)} 0%, ${tone(f, 1)} ${s.band - 6}%, ${tone(f, 2)} ${s.band + 8}%, ${tone(f, 3)} ${s.band + 30}%, ${tone(f, 4)} 100%)`,
  } as CSSProperties
  return (
    <header className="shero">
      <div className="shero__field silk" style={field} />
      <button type="button" className="shero__close" onClick={onClose} aria-label="Fechar detalhes">
        <Icon name="close" size={18} />
      </button>
      <div className="shero__orb" ref={orbRef}>
        <PersonOrb personId={person.id} size={128} lens tracking />
      </div>
      <div className="shero__text">
        <h2 className="shero__name" ref={headingRef} tabIndex={-1}>
          {person.name}
        </h2>
        <p className="shero__rel">{rel}</p>
      </div>
    </header>
  )
}
