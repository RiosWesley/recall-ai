import { personById } from '../../data/directory'
import { Icon } from '../../components/Icon/Icon'
import type { Filters } from './model'
import type { Moment } from './moments'
import './TimelineFilters.css'

interface Props {
  filters: Filters
  onChange: (f: Filters) => void
  moments: Moment[]
}

/** Person as a quiet select: only people who appear in some moment are offered. */
export function TimelineFilters({ filters, onChange, moments }: Props) {
  const ids = [...new Set(moments.flatMap((m) => m.personIds))]
  const people = ids.flatMap((id) => personById.get(id) ?? []).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  if (!people.length) return null
  return (
    <div className="tlfilters">
      <label className="tlfilters__select">
        <span className="visually-hidden">Pessoa</span>
        <select value={filters.personId ?? ''} onChange={(e) => onChange({ personId: e.target.value || undefined })}>
          <option value="">Todas as pessoas</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size={16} />
      </label>
    </div>
  )
}
