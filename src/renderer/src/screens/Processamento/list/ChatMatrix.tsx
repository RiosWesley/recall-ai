import { useState } from 'react'
import type { UiJob } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { chats, type Chat } from '../../../data/directory'
import { formatDate } from '../../../lib/format'
import { CHAT_KINDS, kinds, statusOf } from '../queue'
import { StateMark } from './StateMark'
import { MatrixEstimate } from './MatrixEstimate'
import { useMatrixEstimates } from './useMatrixEstimates'
import { estimateCell } from '../../../lib/estimateText'
import type { Estimate } from '../../../../../shared/estimate.ts'
import './ChatMatrix.css'

/**
 * Reads the chat again from its messages. It spends on the AI engine, so the first click only asks.
 */
function Redo({ chatId }: { chatId: string }) {
  const [asking, setAsking] = useState(false)
  if (!asking)
    return (
      <button type="button" className="prc-matrix__redo" onClick={() => setAsking(true)}>
        Refazer análise
      </button>
    )
  return (
    <span className="prc-matrix__confirm">
      Usa o motor de IA de novo.{' '}
      <button type="button" className="prc-matrix__redo" onClick={() => (setAsking(false), void recall.invoke('chats:reprocess', chatId))}>
        Refazer
      </button>{' '}
      <button type="button" className="prc-matrix__redo" onClick={() => setAsking(false)}>
        Cancelar
      </button>
    </span>
  )
}

const nf = new Intl.NumberFormat('pt-BR')

/** What finishing this chat should cost, with the time under it. */
function LeftCell({ e }: { e: Estimate }) {
  const c = estimateCell(e)
  return (
    <>
      <span>{c.usd}</span>
      <span className="prc-matrix__left-time">{c.time}</span>
    </>
  )
}

/** What a finished step left for this chat, when it is something to count. */
function doneText(kind: string, chat: Chat): string | undefined {
  if (kind === 'index') return `${nf.format(chat.messageCount)} mensagens`
  if (kind === 'extract') return `${nf.format(chat.derived.facts)} fatos`
  if (kind === 'summarize') return `${chat.derived.summaries} de ${chat.monthly.length} meses`
  return undefined
}

const rank = (ws: UiJob[]) => (ws.some((w) => w.status === 'running' || w.status === 'queued') ? 0 : ws.some((w) => w.status !== 'done') ? 1 : 2)

/**
 * Per conversation x kind of work. Ready cells are a quiet tick so the eye lands
 * on what is not ready; a conversation still working sits on top.
 */
export function ChatMatrix({ jobs }: { jobs: UiJob[] }) {
  const rows = chats.map((c) => ({ chat: c, works: jobs.filter((j) => j.chatId === c.id) })).sort((a, b) => rank(a.works) - rank(b.works))
  const est = useMatrixEstimates(rows)
  if (!rows.length) return null
  const ready = rows.filter((c) => rank(c.works) === 2).length
  return (
    <section className="prc-matrix" aria-labelledby="prc-matrix-title">
      <div className="prc-matrix__head">
        <h2 id="prc-matrix-title">Por conversa</h2>
        <span className="rk-num">
          {ready} de {rows.length} conversas prontas
        </span>
      </div>
      {est.total && est.mode && <MatrixEstimate total={est.total} mode={est.mode} current={est.current} onPick={est.pick} />}
      <div className="prc-matrix__card">
        <table>
          <thead>
            <tr>
              <th scope="col">Conversa</th>
              {CHAT_KINDS.map((k) => (
                <th key={k} scope="col">
                  {kinds[k].short}
                </th>
              ))}
              {est.total && <th scope="col">Para terminar</th>}
              <th scope="col">
                <span className="visually-hidden">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ chat, works }) => (
              <tr key={chat.id} className={rank(works) === 0 ? 'is-busy' : ''}>
                <th scope="row">
                  <span className="prc-matrix__chat">{chat.name}</span>
                  {chat.lastImport && <span className="prc-matrix__when rk-num">importada {formatDate(chat.lastImport.at)}</span>}
                </th>
                {CHAT_KINDS.map((k) => {
                  const w = works.find((x) => x.kind === k)
                  if (!w) return <td key={k} />
                  const status = statusOf(w)
                  const text = status === 'rodando' || status === 'pausado' ? `${Math.round(w.progress * 100)}%` : status === 'pronto' ? doneText(k, chat) : undefined
                  return (
                    <td key={k} title={w.error ?? undefined}>
                      <StateMark status={status} progress={w.progress} text={text} />
                    </td>
                  )
                })}
                {est.total && <td className="prc-matrix__left rk-num">{est.byChat.has(chat.id) && <LeftCell e={est.byChat.get(chat.id)!} />}</td>}
                <td className="prc-matrix__act">{rank(works) === 2 && <Redo chatId={chat.id} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
