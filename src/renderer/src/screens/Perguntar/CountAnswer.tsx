import { chatById } from '../../data/directory'
import { known } from './answers'
import { formatDate } from '../../lib/format'
import './CountAnswer.css'

/** Counting questions are answered by counting: the number, where it happened, and when. */
export function CountAnswer({ term, ids }: { term: string; ids: string[] }) {
  const messages = ids.flatMap((id) => known.get(id) ?? [])
  const perChat = [...Map.groupBy(messages, (m) => m.chatId)].map(([chatId, list]) => {
    const chat = chatById.get(chatId)
    return { name: !chat ? 'em uma conversa' : chat.kind === 'direta' ? `na conversa com ${chat.name}` : `em ${chat.name}`, n: list.length }
  })
  const first = messages[0]?.at
  const last = messages.at(-1)?.at
  return (
    <div className="count">
      <p className="count__figure">
        <span className="count__n">{ids.length}</span>
        <span className="count__what">{ids.length === 1 ? 'mensagem cita' : 'mensagens citam'} “{term}”</span>
      </p>
      {/* a saved count draws its detail once its messages arrive */}
      {ids.length > 0 && !first ? null : ids.length > 0 ? (
        <p className="count__detail">
          {perChat.length === 1 ? 'Todas ' : ''}
          {perChat.map((c, i) => (
            <span key={c.name}>
              {i > 0 && (i === perChat.length - 1 ? ' e ' : ', ')}
              {perChat.length > 1 && `${c.n} `}
              {c.name}
            </span>
          ))}
          , {formatDate(first!) === formatDate(last!) ? `em ${formatDate(first!)}` : `de ${formatDate(first!)} a ${formatDate(last!)}`}
        </p>
      ) : (
        <p className="count__detail">
          <a href={`#/buscar?q=${encodeURIComponent(term)}`}>Buscar “{term}” pelo significado</a>
        </p>
      )}
    </div>
  )
}
