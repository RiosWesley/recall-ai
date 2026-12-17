import { useState } from 'react'
import type { UiSyncChat } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { Block } from '../parts/SettingsGroup'
import { ChatPickRow } from './ChatPickRow'
import { useAction } from './useSync'
import '../kit/Input.css'

const PAGE = 30
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** The conversations WhatsApp reported. None is kept until the person turns it on. */
export function ChatPicker({ chats, loading }: { chats: UiSyncChat[] | undefined; loading: boolean }) {
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const { busy, error, run } = useAction()
  const list = chats ?? []
  const q = norm(query.trim())
  const found = q ? list.filter((c) => norm(c.name).includes(q)) : list
  const chosen = list.filter((c) => c.selected).length

  const title = (
    <span className="wa-pick__count rk-num">
      {chosen} de {list.length} {list.length === 1 ? 'escolhida' : 'escolhidas'}
    </span>
  )
  return (
    <Block title="Conversas mantidas em dia" action={list.length ? title : undefined}>
      <p className="wa-foot">Escolha quais conversas o Recall guarda. As outras não são guardadas. Uma conversa já importada recebe as mensagens novas no mesmo lugar, sem repetir as que já estão lá.</p>
      {list.length > 8 && (
        <input className="rk-input wa-pick__search" type="search" placeholder="Filtrar por nome" aria-label="Filtrar conversas por nome" value={query} onChange={(e) => (setQuery(e.target.value), setShown(PAGE))} />
      )}
      {error && (
        <p className="wa-last__error" role="alert">
          {error}
        </p>
      )}
      {!list.length ? (
        <p className="aj-card wa-empty">{loading ? 'Lendo as conversas…' : 'O celular ainda está mandando a lista de conversas. Ela aparece aqui em instantes.'}</p>
      ) : !found.length ? (
        <p className="aj-card wa-empty">Nenhuma conversa com “{query.trim()}” no nome.</p>
      ) : (
        <ul className="aj-card wa-pick">
          {found.slice(0, shown).map((c) => (
            <ChatPickRow key={c.jid} chat={c} disabled={busy} onToggle={(on) => run(() => recall.invoke('sync:choose', c.jid, on))} />
          ))}
        </ul>
      )}
      {found.length > shown && (
        <button type="button" className="btn wa-pick__more" onClick={() => setShown((n) => n + PAGE)}>
          Mostrar mais {Math.min(PAGE, found.length - shown)}
        </button>
      )}
    </Block>
  )
}
