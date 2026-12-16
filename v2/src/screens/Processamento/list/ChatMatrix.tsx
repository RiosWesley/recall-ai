import { chatById, data } from '../../../fixtures/index.ts'
import { formatDate } from '../../../lib/format'
import { KIND_ORDER, kinds, type Work } from '../queue'
import { StateMark } from './StateMark'
import './ChatMatrix.css'

const rank = (ws: Work[]) => (ws.some((w) => w.status !== 'pronto' && w.status !== 'falhou') ? 0 : ws.some((w) => w.status === 'falhou') ? 1 : 2)

/**
 * Per conversation x kind of work. Ready cells are a quiet tick so the eye lands
 * on what is not ready; a conversation still working sits on top.
 */
export function ChatMatrix({ queue }: { queue: Work[] }) {
  const chats = [...data.chats]
    .map((c) => ({ chat: c, works: queue.filter((w) => w.chatId === c.id) }))
    .sort((a, b) => rank(a.works) - rank(b.works) || b.chat.importId.localeCompare(a.chat.importId, undefined, { numeric: true }))
  const importedAt = (chatId: string) => data.imports.find((i) => i.chatId === chatId)?.importedAt ?? ''
  const ready = chats.filter((c) => rank(c.works) === 2).length

  return (
    <section className="prc-matrix" aria-labelledby="prc-matrix-title">
      <div className="prc-matrix__head">
        <h2 id="prc-matrix-title">Por conversa</h2>
        <span className="rk-num">
          {ready} de {chats.length} conversas prontas
        </span>
      </div>
      <div className="prc-matrix__card">
        <table>
          <thead>
            <tr>
              <th scope="col">Conversa</th>
              <th scope="col" title="Pronta assim que a conversa é guardada">
                Palavras
              </th>
              {KIND_ORDER.map((k) => (
                <th key={k} scope="col">
                  {kinds[k].short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chats.map(({ chat, works }) => {
              const busy = rank(works) === 0
              return (
                <tr key={chat.id} className={busy ? 'is-busy' : ''}>
                  <th scope="row">
                    <span className="prc-matrix__chat">{chatById.get(chat.id)!.name}</span>
                    <span className="prc-matrix__when rk-num">importada {formatDate(importedAt(chat.id))}</span>
                  </th>
                  <td>
                    <StateMark status="pronto" />
                  </td>
                  {KIND_ORDER.map((k) => {
                    const w = works.find((x) => x.kind === k)!
                    const p = w.done / w.total
                    const text =
                      w.status === 'rodando' || w.status === 'pausado'
                        ? `${Math.round(p * 100)}%`
                        : w.status === 'falhou'
                          ? `${w.failure!.count} de ${w.total}`
                          : undefined
                    return (
                      <td key={k}>
                        <StateMark status={w.status} progress={p} text={text} />
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
