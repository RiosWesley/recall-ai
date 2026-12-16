import { useState } from 'react'
import { circleLabels, data, personById } from '../../fixtures/index.ts'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import './PersonPicker.css'

const order = Object.keys(circleLabels)
// grouped by circle so each family of colour sits together, like on the graph
const people = data.people.filter((p) => !p.isUser).sort((a, b) => order.indexOf(a.circle) - order.indexOf(b.circle))

interface Props {
  value?: string
  onChange: (personId: string | undefined) => void
}

/** People as small orbs. Picking one keeps their messages and your direct chat with them. */
export function PersonPicker({ value, onChange }: Props) {
  const [pointed, setPointed] = useState<string>()
  const selected = personById.get(pointed ?? value ?? '')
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
            aria-label={p.name}
            title={p.name}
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
            <strong>{selected.name}</strong>, {selected.relation.toLowerCase()}
          </>
        ) : (
          'Qualquer pessoa'
        )}
      </p>
    </fieldset>
  )
}
