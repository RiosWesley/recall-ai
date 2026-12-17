import { useState, type CSSProperties, type Ref } from 'react'
import type { UiPerson } from '../../../../../shared/api.ts'
import { PersonOrb, familyOf } from '../../../components/PersonOrb/PersonOrb'
import { tone } from '../../../components/Orb/families'
import { makeSignature } from '../../../components/Orb/signature'
import { Icon } from '../../../components/Icon/Icon'
import { chatsOf } from '../names'
import './SheetHero.css'

interface Props {
  person: UiPerson
  /** someone only talked about: there is no contact to rename */
  mentioned?: boolean
  /** a name read in the conversations for a contact saved only as a number */
  nameHint?: string | null
  onClose: () => void
  onRename: (name: string) => void
  orbRef: Ref<HTMLDivElement>
  /** focused when the sheet opens, so keyboard and screen readers land on the name */
  headingRef: Ref<HTMLHeadingElement>
}

/**
 * The view's one atmospheric moment: a silk field in the person's family.
 * No text sits on it; the orb (morphed in from the graph) rests on its lower edge.
 * The name can be changed here: a contact saved only as a number gets its name this way.
 */
export function SheetHero({ person, mentioned, nameHint, onClose, onRename, orbRef, headingRef }: Props) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(person.name)
  const f = familyOf(person.id)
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
        {editing ? (
          <form
            className="namefield"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim() && name.trim() !== person.name) onRename(name.trim())
              setEditing(false)
            }}
          >
            <label className="visually-hidden" htmlFor="namefield">
              Nome
            </label>
            <input id="namefield" className="namefield__input" value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setEditing(false))} />
            <button type="submit" className="btn btn--primary">
              Salvar
            </button>
          </form>
        ) : (
          <h2 className="shero__name" ref={headingRef} tabIndex={-1}>
            {person.name}
          </h2>
        )}
        <p className="shero__rel">
          {mentioned ? `Citada em ${chatsOf(person)}` : chatsOf(person)}
          {!editing && !person.isSelf && !mentioned && (
            <>
              {' · '}
              <button type="button" className="shero__rename" onClick={() => (setName(person.name), setEditing(true))}>
                Renomear
              </button>
            </>
          )}
        </p>
        {nameHint && !editing && nameHint !== person.name && (
          <p className="shero__hint">
            Nas conversas, parece ser {nameHint}.{' '}
            <button type="button" className="shero__rename" onClick={() => onRename(nameHint)}>
              Usar este nome
            </button>
          </p>
        )}
      </div>
    </header>
  )
}
