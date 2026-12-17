import { axisMonths, type ChatInfo } from '../model/chats'
import { today } from '../../../data/directory'
import { ChatRow } from './ChatRow'
import { ArchiveBand } from './ArchiveBand'
import './ChatList.css'

interface Props {
  infos: ChatInfo[]
  onClear: () => void
}

const peak = (infos: ChatInfo[]) => Math.max(1, ...infos.flatMap((i) => [...i.months.values()]))

/** Rows share one time axis, so a three-year group and a short chat with a landlord read differently at a glance. */
export function ChatList({ infos, onClear }: Props) {
  if (infos.length === 0) {
    return (
      <div className="chatlist__none" role="status">
        <p>Nenhuma conversa com esses filtros</p>
        <button type="button" className="btn" onClick={onClear}>
          Limpar filtros
        </button>
      </div>
    )
  }
  const max = peak(infos)
  const AXIS_MONTHS = axisMonths(infos, today)
  const years = AXIS_MONTHS.map((m, i) => ({ m, i })).filter(({ m, i }) => i === 0 || m.endsWith('-01'))
  return (
    <section className="chatlist" aria-label="Conversas importadas">
      <div className="chatlist__head" aria-hidden>
        <span className="chatlist__axis" style={{ gridTemplateColumns: `repeat(${AXIS_MONTHS.length}, 1fr)` }}>
          {years.map(({ m, i }) => (
            <span key={m} style={{ gridColumn: `${i + 1} / span 12` }}>
              {m.slice(0, 4)}
            </span>
          ))}
        </span>
        <span className="chatlist__num">Mensagens</span>
      </div>
      <ol className="chatlist__rows">
        {infos.map((info) => (
          <ChatRow key={info.chat.id} info={info} peak={max} axis={AXIS_MONTHS} />
        ))}
      </ol>
      <ArchiveBand infos={infos} axis={AXIS_MONTHS} />
    </section>
  )
}
