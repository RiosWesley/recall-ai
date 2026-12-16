import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { firstName, formatRelative, plural } from '../../lib/format'
import { personById } from '../../fixtures/index.ts'
import { lastImport } from './model'
import './RecentImport.css'

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** What the last import added. Indexing progress lives in the title bar. */
export function RecentImport() {
  const { record, chat, newPeople, newMoments } = lastImport()
  const names = newPeople.map((id) => firstName(personById.get(id)!.name))
  return (
    <section className="rimport" aria-label="Última importação">
      <p className="rimport__chat">{chat.name}</p>
      <p className="rimport__meta">
        Importada {formatRelative(record.importedAt)}, {time.format(new Date(record.importedAt))} · {plural(record.messageCount, 'mensagem', 'mensagens')}
      </p>

      {(newPeople.length > 0 || newMoments.length > 0) && (
        <ul className="rimport__added">
          {newPeople.length > 0 && (
            <li className="rimport__people">
              <span className="rimport__orbs">
                {newPeople.slice(0, 3).map((id) => (
                  <PersonOrb key={id} personId={id} size={24} />
                ))}
              </span>
              {plural(newPeople.length, 'pessoa nova', 'pessoas novas')}: {names.join(', ')}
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
