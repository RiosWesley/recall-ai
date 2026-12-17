import { navigate } from '../../../router/useHashRoute'
import { formatDateTime, plural } from '../../../lib/format'
import { useIpc } from '../../../data/useIpc'
import { Glyph } from '../../Ajustes/kit/Glyph'
import './ImportHistory.css'

/** The newest run of each conversation and how many times it was imported; `runs` comes newest first. */
function latestPerChat<R extends { chatId: number | string }>(runs: R[]): { run: R; times: number }[] {
  const byChat = new Map<R['chatId'], { run: R; times: number }>()
  for (const run of runs) {
    const seen = byChat.get(run.chatId)
    if (seen) seen.times += 1
    else byChat.set(run.chatId, { run, times: 1 })
  }
  return [...byChat.values()]
}

/** One row per conversation, newest import first: importing the same file again does not add a row.
    Unread lines stay visible; nothing is hidden behind "ok". */
export function ImportHistory() {
  const { data: all = [], error } = useIpc('import:history', [], ['data:changed'])
  const runs = latestPerChat(all)
  if (error) return <p role="alert">Não foi possível ler o histórico: {error}</p>
  if (!runs.length) return null
  return (
    <section className="imp-hist" aria-labelledby="imp-hist-title">
      <h2 id="imp-hist-title">Já importadas</h2>
      <ul className="imp-hist__list">
        {runs.map(({ run: r, times }) => (
          <li key={r.chatId}>
            <a
              href={`#/conversas/${r.chatId}`}
              className="imp-hist__row"
              onClick={(e) => {
                e.preventDefault()
                navigate(`/conversas/${r.chatId}`)
              }}
            >
              <span className="imp-hist__main">
                <span className="imp-hist__name">{r.chatName}</span>
                <span className="imp-hist__file">{r.fileName}</span>
                {r.unparsed.length > 0 && (
                  <span className="imp-hist__warn">
                    <Glyph name="warn" size={14} />
                    {plural(r.unparsed.length, 'linha não entendida', 'linhas não entendidas')}
                  </span>
                )}
              </span>
              <span className="imp-hist__count rk-num">
                {plural(r.added, 'nova', 'novas')}
                {r.alreadyPresent > 0 && `, ${r.alreadyPresent} já existiam`}
              </span>
              <time className="imp-hist__date rk-num" dateTime={r.importedAt}>
                {formatDateTime(r.importedAt)}
                {times > 1 && <span className="imp-hist__times">importada {times} vezes</span>}
              </time>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
