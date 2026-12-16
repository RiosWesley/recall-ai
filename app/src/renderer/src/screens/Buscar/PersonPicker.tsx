import { useState } from 'react'
import { chatName, personById, useDirectory, type Person } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import './PersonPicker.css'

interface Props {
  value?: string
  onChange: (personId: string | undefined) => void
}

/**
 * People as small orbs. Picking one keeps their messages and your direct chat with them.
 * People are per chat until merged, so the same name can appear once per chat.
 */
export function PersonPicker({ value, onChange }: Props) {
  useDirectory()
  const [pointed, setPointed] = useState<string>()
  const people: Person[] = [...personById.values()].filter((p) => !p.isUser).sort((a, b) => b.messages - a.messages)
  const selected = personById.get(pointed ?? value ?? '')
  if (!people.length) return null
  return (
    <fieldset className="ppick">
      <legend className="visually-hidden">Pessoa</legend>
      <div className={`ppick__grid ${value ? 'has-selection' : ''}`} onMouseLeave={() => setPointed(undefined)} onBlur={() => setPointed(undefined)}>
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`ppick__orb ${p.id === value ? 'is-selected' : ''}`}
            aria-pressed={p.id === value}
            aria-label={`${p.name}, em ${chatName(p.chatId)}`}
            title={`${p.name}, em ${chatName(p.chatId)}`}
            onMouseEnter={() => setPointed(p.id)}
            onFocus={() => setPointed(p.id)}
            onClick={() => onChange(p.id === value ? undefined : p.id)}
          >
            <PersonOrb personId={p.id} size={28} interactive />
          </button>
        ))}
      </div>
      <p className="ppick__caption">
        {selected ? (
          <>
            <strong>{selected.name}</strong>, em {chatName(selected.chatId)}
          </>
        ) : (
          'Qualquer pessoa'
        )}
      </p>
    </fieldset>
  )
}
