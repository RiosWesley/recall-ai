import { chats, selfName, today } from '../../data/directory'
import { firstName } from '../../lib/format'
import { AskBox } from './AskBox'
import { QuestionChips } from './QuestionChips'
import { countOf, monthLong } from './format'
import { capital, greeting } from './model'
import './HomeHero.css'

interface Props {
  /** people other than you */
  peopleCount: number
  suggested: string[]
  /** your last questions; their answers are saved */
  asked: string[]
}

const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** The top of Início: the day, how much is kept, and the field everything else can be reached from. */
export function HomeHero({ peopleCount, suggested, asked }: Props) {
  const messages = chats.reduce((n, c) => n + c.messageCount, 0)
  const first = chats.flatMap((c) => c.firstAt ?? []).sort()[0]
  const hello = greeting(new Date().getHours())
  return (
    <div className="hhero">
      <p className="t-label">{capital(dayFmt.format(new Date(`${today}T12:00:00`)))}</p>
      <h1 className="hhero__title">{selfName ? `${hello}, ${capital(firstName(selfName))}` : hello}</h1>
      <p className="hhero__lead">
        {countOf(messages, 'mensagem guardada', 'mensagens guardadas')}
        {peopleCount > 0 && `, de ${countOf(peopleCount, 'pessoa', 'pessoas')}`} em {countOf(chats.length, 'conversa', 'conversas')}
        {first && `, desde ${monthLong(first)}`}.
      </p>
      <AskBox />
      <QuestionChips label="Para começar" questions={suggested} />
      <QuestionChips label="Suas últimas perguntas" questions={asked} />
    </div>
  )
}
