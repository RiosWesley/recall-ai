import { messageById, personById, USER_ID } from '../../../fixtures/index.ts'
import { formatDateTime } from '../../../lib/format'
import { Icon } from '../../../components/Icon/Icon'
import { eventsByMessage, factsByMessage, questionsByMessage, type ChatInfo } from '../model/chats'
import { ChatOverview } from './ChatOverview'
import { DerivedFacts } from './DerivedFacts'
import './DerivedPanel.css'

interface Props {
  info: ChatInfo
  selectedId?: string
  onSelect: (messageId: string) => void
  onClear: () => void
}

/** Beside the stream: what this chat produced, or what one selected message produced. */
export function DerivedPanel({ info, selectedId, onSelect, onClear }: Props) {
  const message = selectedId ? messageById.get(selectedId) : undefined
  return (
    <aside className="dpanel" aria-label={message ? 'Desta mensagem' : 'Desta conversa'}>
      {message ? (
        <div className="dpanel__content" key={message.id}>
          <header className="dpanel__head">
            <div>
              <h2>Desta mensagem</h2>
              <p>
                {message.senderId === USER_ID ? 'Você' : personById.get(message.senderId)?.name}, {formatDateTime(message.at)}
              </p>
            </div>
            <button type="button" className="dpanel__close" onClick={onClear} aria-label="Fechar e ver a conversa toda" title="Fechar (Esc)">
              <Icon name="close" size={18} />
            </button>
          </header>
          <DerivedFacts
            facts={factsByMessage.get(message.id) ?? []}
            events={eventsByMessage.get(message.id) ?? []}
            questions={questionsByMessage.get(message.id) ?? []}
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
