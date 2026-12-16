import { data, circleLabels, type Circle } from '../../fixtures/index.ts'
import { Chip } from '../../components/Chip/Chip'
import { Icon } from '../../components/Icon/Icon'
import { periodLabels, type Filters, type Period } from './model'
import './GraphFilters.css'

interface Props {
  filters: Filters
  onChange: (next: Filters) => void
}

const circles = Object.keys(circleLabels) as Circle[]
const periods = Object.keys(periodLabels) as Period[]
const countIn = (c: Circle) => data.people.filter((p) => !p.isUser && p.circle === c).length

/** Circle, period and chat filters. Filters resize and mute orbs; they never move them. */
export function GraphFilters({ filters, onChange }: Props) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...filters, [k]: v })
  return (
    <div className="gfilters">
      <fieldset>
        <legend className="visually-hidden">Círculo</legend>
        <div className="gfilters__chips">
          <Chip selected={filters.circle === 'todos'} onClick={() => set('circle', 'todos')}>
            Todos
          </Chip>
          {circles.map((c) => (
            <Chip key={c} selected={filters.circle === c} count={countIn(c)} onClick={() => set('circle', filters.circle === c ? 'todos' : c)}>
              {circleLabels[c]}
            </Chip>
          ))}
        </div>
      </fieldset>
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
            {data.chats.map((c) => (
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
