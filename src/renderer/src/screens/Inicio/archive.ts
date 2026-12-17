import { chats, today } from '../../data/directory'
import { countOf, monthLong } from './format'
import { capital } from './model'

const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** "Quarta-feira, 16 de dezembro" */
export const dayLabel = () => capital(dayFmt.format(new Date(`${today}T12:00:00`)))

const firstDay = () => chats.flatMap((c) => c.firstAt ?? []).sort()[0]

/** "17.675 mensagens guardadas, de 4 pessoas em 3 conversas, desde setembro de 2023." */
export function archiveLine(peopleCount: number): string {
  const messages = chats.reduce((n, c) => n + c.messageCount, 0)
  const first = firstDay()
  const people = peopleCount > 0 ? `, de ${countOf(peopleCount, 'pessoa', 'pessoas')}` : ''
  return `${countOf(messages, 'mensagem guardada', 'mensagens guardadas')}${people} em ${countOf(chats.length, 'conversa', 'conversas')}${first ? `, desde ${monthLong(first)}` : ''}.`
}

/** How long the archive runs, in words: "3 anos e 3 meses", "8 meses". Empty when nothing is dated. */
export function archiveSpan(): string {
  const first = firstDay()
  if (!first) return ''
  const months = (Number(today.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(first.slice(5, 7))
  const years = Math.floor(months / 12)
  const rest = months % 12
  const parts = [years > 0 && countOf(years, 'ano', 'anos'), (rest > 0 || years === 0) && countOf(Math.max(rest, 1), 'mês', 'meses')]
  return parts.filter(Boolean).join(' e ')
}
