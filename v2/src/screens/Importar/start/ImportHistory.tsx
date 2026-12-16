import { chatById } from '../../../fixtures/index.ts'
import { navigate } from '../../../router/useHashRoute'
import { formatDateTime, plural } from '../../../lib/format'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { pastImports } from '../scenario'
import './ImportHistory.css'

/** Every import so far, newest first. Warnings stay visible; nothing is hidden behind "ok". */
export function ImportHistory() {
  return (
    <section className="imp-hist" aria-labelledby="imp-hist-title">
      <h2 id="imp-hist-title">Já importadas</h2>
      <ul className="imp-hist__list">
        {pastImports.map((r) => {
          const chat = chatById.get(r.chatId)!
          return (
            <li key={r.id}>
              <a
                href={`#/conversas/${chat.id}`}
                className="imp-hist__row"
                onClick={(e) => {
                  e.preventDefault()
                  navigate(`/conversas/${chat.id}`)
                }}
              >
                <span className="imp-hist__main">
                  <span className="imp-hist__name">{chat.name}</span>
                  <span className="imp-hist__file">{r.fileName}</span>
                  {r.warning && (
                    <span className="imp-hist__warn">
                      <Glyph name="warn" size={14} />
                      {r.warning}
                    </span>
                  )}
                </span>
                <span className="imp-hist__count rk-num">{plural(r.messageCount, 'mensagem', 'mensagens')}</span>
                <time className="imp-hist__date rk-num" dateTime={r.importedAt}>
                  {formatDateTime(r.importedAt)}
                </time>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
