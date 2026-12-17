import type { UiMessage } from '../../../../shared/api.ts'
import { today } from '../../data/directory'
import { MessageExcerpt } from '../../components/MessageExcerpt/MessageExcerpt'
import { HomeSection } from './HomeSection'
import './MemoryMessages.css'

const yearsLabel = (year: string) => {
  const n = Number(today.slice(0, 4)) - Number(year)
  return n === 1 ? 'Há um ano' : `Há ${n} anos`
}

/**
 * This week in earlier years, straight from the messages: what Início remembers before
 * anything was extracted. Each message opens in its conversation, at that point.
 */
export function MemoryMessages({ messages }: { messages: UiMessage[] }) {
  const years = [...Map.groupBy(messages, (m) => m.at.slice(0, 4))]
  return (
    <HomeSection title="Nesta semana, em outros anos" className="memmsg">
      {years.map(([year, list]) => (
        <div key={year} className="memmsg__year">
          <h3 className="memmsg__label">
            {yearsLabel(year)} <span>{year}</span>
          </h3>
          <ul>
            {list.map((m) => (
              <li key={m.id}>
                <MessageExcerpt message={m} />
                <a className="memmsg__open" href={`#/conversas/${m.chatId}?m=${m.id}`}>
                  Ver na conversa
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </HomeSection>
  )
}
