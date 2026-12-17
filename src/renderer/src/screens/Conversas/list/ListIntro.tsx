import type { ChatInfo } from '../model/chats'
import { ChatFiltersPanel, type ChatFilters } from './ChatFiltersPanel'
import './ListIntro.css'

interface Props {
  /** data line above the title; none while loading */
  label?: string
  infos: ChatInfo[]
  filters: ChatFilters
  onFilters: (f: ChatFilters) => void
  shownCount: number
  disabled: boolean
}

/** Left column: the title and the filters. The count shows only while filters hide something. */
export function ListIntro({ label, infos, filters, onFilters, shownCount, disabled }: Props) {
  return (
    <aside className="lintro">
      <p className="t-label">{label}</p>
      <h1 className="t-display">Conversas</h1>
      <ChatFiltersPanel infos={infos} filters={filters} onChange={onFilters} disabled={disabled} />
      <p className="lintro__count" aria-live="polite">
        {!disabled && shownCount < infos.length && `${shownCount} de ${infos.length} conversas`}
      </p>
    </aside>
  )
}
