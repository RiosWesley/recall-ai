import { selfName } from '../../data/directory'
import { firstName } from '../../lib/format'
import { AskBox } from './AskBox'
import { QuestionChips } from './QuestionChips'
import { archiveLine, dayLabel } from './archive'
import { capital, greeting } from './model'
import './HomeHero.css'

interface Props {
  /** people other than you */
  peopleCount: number
  suggested: string[]
  /** your last questions; their answers are saved */
  asked: string[]
}

/** The top of Início: the day, how much is kept, and the field everything else can be reached from. */
export function HomeHero({ peopleCount, suggested, asked }: Props) {
  const hello = greeting(new Date().getHours())
  return (
    <div className="hhero">
      <p className="t-label">{dayLabel()}</p>
      <h1 className="hhero__title">{selfName ? `${hello}, ${capital(firstName(selfName))}` : hello}</h1>
      <p className="hhero__lead">{archiveLine(peopleCount)}</p>
      <AskBox />
      <QuestionChips label="Para começar" questions={suggested} />
      <QuestionChips label="Suas últimas perguntas" questions={asked} />
    </div>
  )
}
