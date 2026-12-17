import { useState } from 'react'
import type { Chat } from '../../../data/directory'
import { recall } from '../../../data/bridge'
import { errorText } from '../../../data/useIpc'
import { navigate, useHashRoute } from '../../../router/useHashRoute'
import { PanelSection } from '../reader/PanelSection'
import { MergeDialog } from './MergeDialog'
import './MergeEntry.css'

/**
 * In the reader's side panel: joining this chat with another one. The dialog lives in the address
 * (?juntar), so Ajustes › WhatsApp can open it straight from a chat that could not tell where it belonged.
 */
export function MergeEntry({ chat }: { chat: Chat }) {
  const open = useHashRoute().params.has('juntar')
  const [error, setError] = useState<string | null>(null)
  const merge = (into: string) =>
    recall.invoke('chats:merge', chat.id, into).then(
      () => navigate(`/conversas/${into}`),
      (e: unknown) => setError(errorText(e)),
    )
  return (
    <PanelSection title="Mesma conversa em dois lugares?">
      <p className="mentry__text">Se esta conversa também está em outra, junte as duas: as mensagens repetidas ficam uma vez só.</p>
      {error && (
        <p className="mentry__text" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn mentry__open" onClick={() => (setError(null), navigate(`/conversas/${chat.id}?juntar`))}>
        Juntar com outra conversa
      </button>
      {open && <MergeDialog from={chat} onMerge={merge} onClose={() => navigate(`/conversas/${chat.id}`)} />}
    </PanelSection>
  )
}
