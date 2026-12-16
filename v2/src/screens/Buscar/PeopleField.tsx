import { useState, type CSSProperties } from 'react'
import { personById } from '../../fixtures/index.ts'
import { PersonOrb, familyOf } from '../../components/PersonOrb/PersonOrb'
import { LiquidNeck } from '../../components/Orb/LiquidNeck'
import { neckAlpha, neckWidth } from '../../components/Orb/neck'
import { FIELD, fieldNecks, fieldNodes } from './fieldLayout'
import './PeopleField.css'

interface Props {
  value?: string
  onChange: (personId: string | undefined) => void
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

/**
 * Before a search: everyone you talk to, as glass sized by how much they wrote,
 * clumped by circle and joined where they talk to each other. Picking someone
 * narrows the search to them; they swell and the rest step back.
 */
export function PeopleField({ value, onChange }: Props) {
  const [pointed, setPointed] = useState<string>()
  const shown = personById.get(pointed ?? value ?? '')
  return (
    <fieldset className={`pfield ${value ? 'has-selection' : ''}`}>
      <legend className="visually-hidden">Buscar nas mensagens de</legend>
      <div className="pfield__box">
        <svg className="pfield__necks" viewBox={`0 0 ${FIELD.w} ${FIELD.h}`} aria-hidden>
          {fieldNecks.map(({ e, a, b }) => (
            <LiquidNeck
              key={`${e.a}-${e.b}`}
              id={`pf-${e.a}-${e.b}`}
              a={a}
              b={b}
              fa={familyOf(a.person.id)}
              fb={familyOf(b.person.id)}
              width={Math.min(neckWidth(e.weight), Math.min(a.r, b.r) * 0.5)}
              alpha={neckAlpha(e.weight)}
            />
          ))}
        </svg>
        {fieldNodes.map((n) => {
          const d = n.r * 2
          const selected = n.person.id === value
          return (
            <button
              key={n.person.id}
              type="button"
              className={`pfield__orb ${selected ? 'is-selected' : ''}`}
              style={{ left: pct(n.x, FIELD.w), top: pct(n.y, FIELD.h), '--d': `${(d / FIELD.w) * 100}cqw` } as CSSProperties}
              aria-pressed={selected}
              aria-label={n.person.name}
              onPointerEnter={() => setPointed(n.person.id)}
              onPointerLeave={() => setPointed(undefined)}
              onFocus={() => setPointed(n.person.id)}
              onBlur={() => setPointed(undefined)}
              onClick={() => onChange(selected ? undefined : n.person.id)}
            >
              <PersonOrb personId={n.person.id} size={d} interactive lens={d >= 120} style={{ '--s': 'var(--d)' } as CSSProperties} />
            </button>
          )
        })}
      </div>
      <p className="pfield__caption" aria-hidden>
        {shown ? (
          <>
            <strong>{shown.name}</strong> {shown.relation}
          </>
        ) : (
          'Qualquer pessoa'
        )}
      </p>
    </fieldset>
  )
}
