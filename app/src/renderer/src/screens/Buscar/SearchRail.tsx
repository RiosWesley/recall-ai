import { chats, today, useDirectory } from '../../data/directory'
import { Chip } from '../../components/Chip/Chip'
import { Icon } from '../../components/Icon/Icon'
import { formatDate } from '../../lib/format'
import { periods, type Filters } from './search/engine'
import type { ParamPatch } from './useHashParams'
import { PersonPicker } from './PersonPicker'
import './SearchRail.css'

interface Props {
  filters: Filters
  onChange: (patch: ParamPatch) => void
}

const senders = [
  { id: undefined, label: 'Qualquer pessoa' },
  { id: 'voce', label: 'Você' },
  { id: 'outros', label: 'Os outros' },
] as const

/** Left column: title and the filters that narrow where the search looks. */
export function SearchRail({ filters, onChange }: Props) {
  useDirectory()
  const presets = periods(today)
  const period = presets.find((p) => p.de === filters.de && p.ate === filters.ate)
  const hasFilters = Boolean(filters.pessoa || filters.conversa || filters.de || filters.ate || filters.enviou)
  return (
    <aside className="srail">
      <p className="t-label">
        {chats.reduce((n, c) => n + c.messageCount, 0)} mensagens em {chats.length} conversas
      </p>
      <h1 className="t-display">Buscar</h1>
      <p className="t-purpose">Acha as mensagens em que isso foi escrito, para você ler.</p>

      <PersonPicker value={filters.pessoa} onChange={(pessoa) => onChange({ pessoa })} />

      <label className="srail__select">
        <span className="visually-hidden">Conversa</span>
        <span className="srail__select-box">
          <select value={filters.conversa ?? ''} onChange={(e) => onChange({ conversa: e.target.value })}>
            <option value="">Todas as conversas</option>
            {chats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} />
        </span>
      </label>

      <fieldset className="srail__group">
        <legend className="visually-hidden">Período</legend>
        <div className="srail__chips">
          {presets.map((p) => (
            <Chip key={p.id} selected={period?.id === p.id} onClick={() => onChange({ de: p.de, ate: p.ate })}>
              {p.label}
            </Chip>
          ))}
          {/* a range from a deep link that matches no preset; pressing it clears it */}
          {!period && (
            <Chip selected onClick={() => onChange({ de: undefined, ate: undefined })}>
              {[filters.de && `De ${formatDate(filters.de)}`, filters.ate && `até ${formatDate(filters.ate)}`].filter(Boolean).join(' ')}
            </Chip>
          )}
        </div>
      </fieldset>

      <fieldset className="srail__group">
        <legend className="t-label">Quem enviou</legend>
        <div className="srail__chips">
          {senders.map((s) => (
            <Chip key={s.label} selected={filters.enviou === s.id} onClick={() => onChange({ enviou: s.id })}>
              {s.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <button
        type="button"
        className="btn srail__clear"
        disabled={!hasFilters}
        onClick={() => onChange({ pessoa: undefined, conversa: undefined, de: undefined, ate: undefined, enviou: undefined })}
      >
        Limpar filtros
      </button>
    </aside>
  )
}
