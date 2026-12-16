import { personById } from '../../../data/directory'
import { Chip } from '../../../components/Chip/Chip'
import type { ChatInfo } from '../model/chats'
import { FieldSelect } from './FieldSelect'
import './ChatFiltersPanel.css'

export interface ChatFilters {
  kind: 'todas' | 'grupo' | 'direta'
  /** a name: the same person is a separate participant in each chat until merged */
  person: string | 'todas'
  sort: 'recente' | 'volume' | 'antiga' | 'nome'
}

export const ALL_FILTERS: ChatFilters = { kind: 'todas', person: 'todas', sort: 'recente' }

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

/** Kind, person and order. Counts are conversations, computed from what is imported. */
export function ChatFiltersPanel({ infos, filters, onChange, disabled }: Props) {
  const set = <K extends keyof ChatFilters>(k: K, v: ChatFilters[K]) => onChange({ ...filters, [k]: v })
  const ids = new Set(infos.flatMap((i) => i.people.map((id) => personById.get(id)?.personId ?? '')))
  const people = [...ids].flatMap((id) => personById.get(id) ?? []).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  return (
    <div className="cfilters">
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
      <FieldSelect label="Com a pessoa" value={filters.person} onChange={(v) => set('person', v)} disabled={disabled}>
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
