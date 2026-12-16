import { circleLabels, data, type Circle } from '../../fixtures/index.ts'
import { Chip } from '../../components/Chip/Chip'
import { Icon } from '../../components/Icon/Icon'
import type { Filters } from './model'
import { kindLabels, moments, type Kind } from './moments'
import './TimelineFilters.css'

interface Props {
  filters: Filters
  onChange: (f: Filters) => void
}

const kinds = Object.keys(kindLabels) as Kind[]
const circles = Object.keys(circleLabels) as Circle[]
const kindCount = (k: Kind) => moments.filter((m) => m.kind === k).length
const people = data.people.filter((p) => !p.isUser)

/** Kind of moment as chips (the common cut), circle and person as quiet selects. */
export function TimelineFilters({ filters, onChange }: Props) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...filters, [k]: v || undefined })
  return (
    <div className="tlfilters">
      <div className="tlfilters__chips" role="group" aria-label="Tipo de momento">
        <Chip selected={!filters.kind} onClick={() => set('kind', undefined)}>
          Todos
        </Chip>
        {kinds.map((k) => (
          <Chip key={k} selected={filters.kind === k} count={kindCount(k)} onClick={() => set('kind', filters.kind === k ? undefined : k)}>
            {kindLabels[k]}
          </Chip>
        ))}
      </div>
      <label className="tlfilters__select">
        <span className="visually-hidden">Círculo</span>
        <select value={filters.circle ?? ''} onChange={(e) => set('circle', (e.target.value || undefined) as Circle | undefined)}>
          <option value="">Todos os círculos</option>
          {circles.map((c) => (
            <option key={c} value={c}>
              {circleLabels[c]}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size={16} />
      </label>
      <label className="tlfilters__select">
        <span className="visually-hidden">Pessoa</span>
        <select value={filters.personId ?? ''} onChange={(e) => set('personId', e.target.value)}>
          <option value="">Todas as pessoas</option>
          {circles.map((c) => (
            <optgroup key={c} label={circleLabels[c]}>
              {people
                .filter((p) => p.circle === c)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <Icon name="chevronDown" size={16} />
      </label>
    </div>
  )
}
