import { chats } from '../../data/directory'
import { Chip } from '../../components/Chip/Chip'
import { Icon } from '../../components/Icon/Icon'
import { periodLabels, type Filters, type Period } from './model'
import './GraphFilters.css'

interface Props {
  filters: Filters
  onChange: (next: Filters) => void
}

const periods = Object.keys(periodLabels) as Period[]

/** Period and chat filters. Filters resize and mute orbs; they never move them. */
export function GraphFilters({ filters, onChange }: Props) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...filters, [k]: v })
  return (
    <div className="gfilters">
      <fieldset>
        <legend className="visually-hidden">Período</legend>
        <div className="gfilters__chips">
          {periods.map((p) => (
            <Chip key={p} selected={filters.period === p} onClick={() => set('period', p)}>
              {periodLabels[p]}
            </Chip>
          ))}
        </div>
      </fieldset>
      <label className="gfilters__select">
        <span className="visually-hidden">Conversa</span>
        <span className="gfilters__select-box">
          <select value={filters.chatId} onChange={(e) => set('chatId', e.target.value)}>
            <option value="todas">Todas as conversas</option>
            {chats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} />
        </span>
      </label>
    </div>
  )
}
