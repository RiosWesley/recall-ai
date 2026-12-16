import type { Chat, Message } from '../../../fixtures/index.ts'
import { formatRelative, plural } from '../../../lib/format'
import { navigate } from '../../../router/useHashRoute'
import { SheetSection } from './SheetSection'
import './SharedChats.css'

interface Props {
  personId: string
  firstName: string
  chats: Chat[]
  messages: Message[]
}

/** Chats you share with this person, with how much they say in each. */
export function SharedChats({ personId, firstName, chats, messages }: Props) {
  return (
    <SheetSection title="Conversas em comum">
      <ul className="slist">
        {chats.map((c) => {
          const inChat = messages.filter((m) => m.chatId === c.id)
          const theirs = inChat.filter((m) => m.senderId === personId).length
          const last = inChat.at(-1)
          return (
            <li key={c.id}>
              <button type="button" className="schat" onClick={() => navigate(`/conversas/${c.id}`)}>
                <span className="schat__name">{c.name}</span>
                <span className="schat__meta">
                  {c.kind === 'direta' ? 'Conversa direta' : `Grupo de ${c.memberIds.length}`}, {plural(theirs, 'mensagem', 'mensagens')} de {firstName}
                  {last && `, última ${formatRelative(last.at)}`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </SheetSection>
  )
}
