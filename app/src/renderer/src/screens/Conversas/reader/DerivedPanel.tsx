import { senderName } from '../../../data/directory'
import { formatDateTime } from '../../../lib/format'
import { Icon } from '../../../components/Icon/Icon'
import type { ReaderInfo } from '../model/chats'
import { ChatOverview } from './ChatOverview'
import { DerivedFacts } from './DerivedFacts'
import './DerivedPanel.css'

interface Props {
  info: ReaderInfo
  selectedId?: string
  onSelect: (messageId: string) => void
  onClear: () => void
}

/** Beside the stream: what this chat produced, or what one selected message produced. */
export function DerivedPanel({ info, selectedId, onSelect, onClear }: Props) {
  const message = selectedId ? info.messageById.get(selectedId) : undefined
  return (
    <aside className="dpanel sheet-scroll" aria-label={message ? 'Desta mensagem' : 'Desta conversa'}>
      {message ? (
        <div className="dpanel__content">
          <header className="dpanel__head">
            <div>
              <h2>Desta mensagem</h2>
              <p>
                {senderName(message.senderId)}, {formatDateTime(message.at)}
              </p>
            </div>
            <button type="button" className="dpanel__close" onClick={onClear} aria-label="Fechar e ver a conversa toda" title="Fechar (Esc)">
              <Icon name="close" size={18} />
            </button>
          </header>
          <DerivedFacts
            facts={info.factsByMessage.get(message.id) ?? []}
            events={info.eventsByMessage.get(message.id) ?? []}
            factsQueued={!!info.processing?.factsQueued}
          />
        </div>
      ) : (
        <div className="dpanel__content" key="overview">
          <ChatOverview info={info} onSelect={onSelect} />
        </div>
      )}
    </aside>
  )
}
