import { useMemo, useState } from 'react'
import type { ChatInfo } from '../model/chats'
import { personById } from '../../../data/directory'
import { ListIntro } from './ListIntro'
import { ChatList } from './ChatList'
import { EmptyState } from './EmptyState'
import { LoadingList } from './LoadingList'
import { ALL_FILTERS, type ChatFilters } from './ChatFiltersPanel'
import './ConversasList.css'

interface Props {
  infos: ChatInfo[]
  loading: boolean
  notice?: string
}

const sorters: Record<ChatFilters['sort'], (a: ChatInfo, b: ChatInfo) => number> = {
  recente: (a, b) => b.last.localeCompare(a.last),
  volume: (a, b) => b.chat.messageCount - a.chat.messageCount,
  antiga: (a, b) => a.first.localeCompare(b.first),
  nome: (a, b) => a.chat.name.localeCompare(b.chat.name, 'pt-BR'),
}

/** Choose a conversation: intro and filters on the left, the conversations on one shared time axis. */
export function ConversasList({ infos, loading, notice }: Props) {
  const [filters, setFilters] = useState<ChatFilters>(ALL_FILTERS)
  const shown = useMemo(
    () =>
      infos
        .filter(
          (c) =>
            (filters.kind === 'todas' || c.chat.kind === filters.kind) &&
            (filters.person === 'todas' || c.people.some((id) => personById.get(id)?.name === filters.person)),
        )
        .sort(sorters[filters.sort]),
    [infos, filters],
  )

  if (!loading && infos.length === 0) return <EmptyState />

  const total = infos.reduce((n, c) => n + c.chat.messageCount, 0)
  // people are per chat until merged, so the same name in two chats counts once here
  const people = new Set(infos.flatMap((c) => c.people.map((id) => personById.get(id)?.name))).size
  return (
    <div className="clist">
      <ListIntro
        label={loading ? undefined : `${total} mensagens de ${people} pessoas`}
        infos={infos}
        filters={filters}
        onFilters={setFilters}
        shownCount={shown.length}
        disabled={loading}
      />
      <div className="clist__main">
        {notice && (
          <p className="clist__notice" role="status">
            {notice}
          </p>
        )}
        {loading ? (
          <LoadingList rows={4} />
        ) : (
          <ChatList infos={shown} onClear={() => setFilters(ALL_FILTERS)} />
        )}
      </div>
    </div>
  )
}
