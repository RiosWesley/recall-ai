import type { UiEvent, UiImportRun } from '../../../../shared/api.ts'
import { chats } from '../../data/directory'
import { Icon } from '../../components/Icon/Icon'
import { formatDate, formatRelative, plural } from '../../lib/format'
import { BandSection } from './BandSection'
import { capital } from './model'
import './RecentImport.css'

/** how many moments the column holds under the chat itself */
const SHOWN = 2

/** What the last import brought: the chat, and the moments it put on the timeline. Indexing progress lives in the title bar. */
export function RecentImport({ run, events }: { run: UiImportRun; events: UiEvent[] }) {
  const chat = chats.find((c) => c.id === run.chatId)
  const elsewhere = new Set(chats.filter((c) => c.id !== run.chatId).flatMap((c) => c.participants.map((p) => p.personId)))
  const newPeople = (chat?.participants ?? []).filter((p) => !p.isSelf && !elsewhere.has(p.personId)).length
  const moments = events.filter((e) => e.chatId === run.chatId)
  const shown = moments.slice(-SHOWN).reverse()
  const counts = [plural(run.total, 'mensagem', 'mensagens'), newPeople > 0 && plural(newPeople, 'pessoa nova', 'pessoas novas'), moments.length > 0 && plural(moments.length, 'momento', 'momentos')]
  return (
    // imported_at is stored as UTC without a zone
    <BandSection title="Última importação" note={capital(formatRelative(`${run.importedAt}Z`))}>
      <ul className="brows">
        <li>
          <a className="brow" href={`#/conversas/${run.chatId}`} title={run.chatName}>
            <span className="rimport__glyph">
              <Icon name="chats" size={18} />
            </span>
            <span className="brow__text">
              <span className="brow__main">{run.chatName}</span>
              <span className="brow__detail">{counts.filter(Boolean).join(' · ')}</span>
            </span>
          </a>
        </li>
        {shown.map((m) => (
          <li key={m.id}>
            <a className="brow" href={`#/linha-do-tempo?evento=${m.id}`} title={m.title}>
              <span className="rimport__glyph">
                <Icon name="timeline" size={18} />
              </span>
              <span className="brow__text">
                <span className="brow__main">{m.title}</span>
                <span className="brow__detail">{formatDate(m.date)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </BandSection>
  )
}
