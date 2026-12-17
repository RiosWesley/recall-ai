import { chatById } from '../../../data/directory'
import type { UiPersonDetail } from '../../../../../shared/api.ts'
import { formatRelative, plural } from '../../../lib/format'
import { navigate } from '../../../router/useHashRoute'
import { SheetSection } from './SheetSection'
import './SharedChats.css'

interface Props {
  participants: UiPersonDetail['participants']
  /** shown only when the person spans more than one chat: takes that chat's name back out */
  onSeparate?: (participantId: string) => void
}

/** Each chat the person is in, under the name they have there. */
export function SharedChats({ participants, onSeparate }: Props) {
  return (
    <SheetSection title="Conversas">
      <ul className="slist slist--links sheet-card">
        {participants.map((p) => {
          const chat = chatById.get(p.chatId)
          return (
            <li key={p.id} className="schat__row">
              <button type="button" className="schat sheet-row" onClick={() => navigate(`/conversas/${p.chatId}`)}>
                <span className="schat__name">{chat?.name}</span>
                <span className="schat__meta">
                  {p.name}, {plural(p.messages, 'mensagem', 'mensagens')}
                  {p.lastAt && `, última ${formatRelative(p.lastAt)}`}
                </span>
              </button>
              {onSeparate && (
                <button type="button" className="schat__split spill" onClick={() => onSeparate(p.id)}>
                  Separar
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </SheetSection>
  )
}
