import type { UiEvent, UiImportRun } from '../../../../shared/api.ts'
import { chats } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { formatRelative, plural, shortName } from '../../lib/format'
import './RecentImport.css'

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** What the last import added: people seen in no other chat, moments sourced from it. Indexing progress lives in the title bar. */
export function RecentImport({ run, events }: { run: UiImportRun; events: UiEvent[] }) {
  const chat = chats.find((c) => c.id === run.chatId)
  const elsewhere = new Set(chats.filter((c) => c.id !== run.chatId).flatMap((c) => c.participants.map((p) => p.personId)))
  const newPeople = (chat?.participants ?? []).filter((p) => !p.isSelf && !elsewhere.has(p.personId))
  const newMoments = events.filter((e) => e.chatId === run.chatId).slice(-3)
  // imported_at is stored as UTC without a zone
  const at = `${run.importedAt}Z`
  return (
    <section className="rimport" aria-label="Última importação">
      <p className="rimport__chat">{run.chatName}</p>
      <p className="rimport__meta">
        Importada {formatRelative(at)}, {time.format(new Date(at))} · {plural(run.total, 'mensagem', 'mensagens')}
      </p>

      {(newPeople.length > 0 || newMoments.length > 0) && (
        <ul className="rimport__added">
          {newPeople.length > 0 && (
            <li className="rimport__people">
              <span className="rimport__orbs">
                {newPeople.slice(0, 3).map((p) => (
                  <PersonOrb key={p.id} personId={p.id} size={24} />
                ))}
              </span>
              {plural(newPeople.length, 'pessoa só nesta conversa', 'pessoas só nesta conversa')}: {newPeople.slice(0, 3).map((p) => shortName(p.name)).join(', ')}
              {newPeople.length > 3 && ` e mais ${newPeople.length - 3}`}
            </li>
          )}
          {newMoments.map((m) => (
            <li key={m.id}>
              <a href={`#/linha-do-tempo?evento=${m.id}`}>{m.title}</a> entrou na linha do tempo
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
