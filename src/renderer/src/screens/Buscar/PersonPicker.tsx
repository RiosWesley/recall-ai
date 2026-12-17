import { useState } from 'react'
import { chatName, chats, people as everyone, personById, useDirectory, type Person } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import './PersonPicker.css'

const where = (p: Person) => {
  const n = chats.filter((c) => c.participants.some((x) => x.personId === p.personId)).length
  return n > 1 ? `em ${n} conversas` : `em ${chatName(p.chatId)}`
}

interface Props {
  value?: string
  onChange: (personId: string | undefined) => void
}

/**
 * People as small orbs. Picking one keeps their messages and your direct chats with them,
 * in every chat they were joined across in Pessoas.
 */
export function PersonPicker({ value, onChange }: Props) {
  useDirectory()
  const [pointed, setPointed] = useState<string>()
  const people: Person[] = everyone.filter((p) => !p.isUser)
  const selected = personById.get(pointed ?? value ?? '')
  // an old link may carry a participant id; the person it belongs to is what is selected
  const chosen = value && personById.get(value)?.personId
  if (!people.length) return null
  return (
    <fieldset className="ppick">
      <legend className="visually-hidden">Pessoa</legend>
      <div className={`ppick__grid ${value ? 'has-selection' : ''}`} onMouseLeave={() => setPointed(undefined)} onBlur={() => setPointed(undefined)}>
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`ppick__orb ${p.id === chosen ? 'is-selected' : ''}`}
            aria-pressed={p.id === chosen}
            aria-label={`${p.name}, ${where(p)}`}
            title={`${p.name}, ${where(p)}`}
            onMouseEnter={() => setPointed(p.id)}
            onFocus={() => setPointed(p.id)}
            onClick={() => onChange(p.id === chosen ? undefined : p.id)}
          >
            <PersonOrb personId={p.id} size={28} interactive />
          </button>
        ))}
      </div>
      <p className="ppick__caption">
        {selected ? (
          <>
            <strong>{selected.name}</strong>, {where(selected)}
          </>
        ) : (
          'Qualquer pessoa'
        )}
      </p>
    </fieldset>
  )
}
