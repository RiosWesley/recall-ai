import { circleLabels, personById, type Circle } from '../../../fixtures/index.ts'
import { Chip } from '../../../components/Chip/Chip'
import type { ChatInfo } from '../model/chats'
import { FieldSelect } from './FieldSelect'
import './ChatFiltersPanel.css'

export interface ChatFilters {
  circle: Circle | 'todos'
  kind: 'todas' | 'grupo' | 'direta'
  personId: string | 'todas'
  sort: 'recente' | 'volume' | 'antiga' | 'nome'
}

export const ALL_FILTERS: ChatFilters = { circle: 'todos', kind: 'todas', personId: 'todas', sort: 'recente' }

const kinds: { value: ChatFilters['kind']; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'grupo', label: 'Grupos' },
  { value: 'direta', label: 'Diretas' },
]

const sorts: { value: ChatFilters['sort']; label: string }[] = [
  { value: 'recente', label: 'Atividade mais recente' },
  { value: 'volume', label: 'Mais mensagens' },
  { value: 'antiga', label: 'Começou há mais tempo' },
  { value: 'nome', label: 'Nome' },
]

interface Props {
  infos: ChatInfo[]
  filters: ChatFilters
  onChange: (f: ChatFilters) => void
  disabled: boolean
}

/** Circle, kind, person and order. Counts are conversations, computed from what is imported. */
export function ChatFiltersPanel({ infos, filters, onChange, disabled }: Props) {
  const set = <K extends keyof ChatFilters>(k: K, v: ChatFilters[K]) => onChange({ ...filters, [k]: v })
  const circles = (Object.keys(circleLabels) as Circle[]).filter((c) => infos.some((i) => i.chat.circle === c))
  const people = [...new Set(infos.flatMap((i) => i.people))]
    .map((id) => personById.get(id)!)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  return (
    <div className="cfilters">
      <fieldset disabled={disabled}>
        <legend className="t-label">Círculo</legend>
        <div className="cfilters__chips">
          <Chip selected={filters.circle === 'todos'} onClick={() => set('circle', 'todos')}>
            Todos
          </Chip>
          {circles.map((c) => (
            <Chip
              key={c}
              selected={filters.circle === c}
              count={infos.filter((i) => i.chat.circle === c).length}
              onClick={() => set('circle', filters.circle === c ? 'todos' : c)}
            >
              {circleLabels[c]}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={disabled}>
        <legend className="t-label">Tipo</legend>
        <div className="cfilters__chips">
          {kinds.map((k) => (
            <Chip key={k.value} selected={filters.kind === k.value} onClick={() => set('kind', k.value)}>
              {k.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      <FieldSelect label="Com a pessoa" value={filters.personId} onChange={(v) => set('personId', v)} disabled={disabled}>
        <option value="todas">Qualquer pessoa</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </FieldSelect>
      <FieldSelect label="Ordenar por" value={filters.sort} onChange={(v) => set('sort', v as ChatFilters['sort'])} disabled={disabled}>
        {sorts.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </FieldSelect>
    </div>
  )
}
