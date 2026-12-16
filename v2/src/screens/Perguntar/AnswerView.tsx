import { useMemo, useState } from 'react'
import { chatById, messageById, personById, USER_ID } from '../../fixtures/index.ts'
import { formatDateTime, formatRelative } from '../../lib/format'
import { plainText, sourcesOf, type Answer } from './answers'
import { useAnswerStream } from './useAnswerStream'
import { StatusLine } from './StatusLine'
import { AnswerText } from './AnswerText'
import { CountAnswer } from './CountAnswer'
import { NotFound } from './NotFound'
import { SourceList } from './SourceList'
import { CopyButton } from './CopyButton'
import { EngineNote } from './EngineNote'
import { AskField } from './AskField'
import { LiquidOrb } from '../../components/Orb/LiquidOrb'
import { familyOf } from '../../components/PersonOrb/PersonOrb'
import './AnswerView.css'

interface Props {
  answer: Answer
  stream: boolean
  cited?: number
  onCite: (n: number | undefined) => void
  onAsk: (q: string) => void
}

/** Answer text with [n] markers, then the sources, so a pasted answer stays checkable. */
function copyText(a: Answer, ids: string[]): string {
  if (a.kind !== 'resposta') return plainText(a)
  const num = new Map(ids.map((id, i) => [id, i + 1]))
  const body = a.segments.map((s) => `${s.text}${s.cites.map((c) => `[${num.get(c)}]`).join('')}`).join('')
  const refs = ids.map((id, i) => {
    const m = messageById.get(id)!
    const who = m.senderId === USER_ID ? 'Você' : personById.get(m.senderId)?.name
    return `[${i + 1}] ${who}, ${chatById.get(m.chatId)?.name}, ${formatDateTime(m.at)}: “${m.text}”`
  })
  return `${a.question}\n\n${body}\n\n${refs.join('\n')}`
}

/** The question, the answer clause by clause with numbered citations, and its sources beside (wide) or below (narrow). */
export function AnswerView({ answer, stream, cited, onCite, onAsk }: Props) {
  const ids = useMemo(() => sourcesOf(answer), [answer])
  const numberOf = useMemo(() => new Map(ids.map((id, i) => [id, i + 1])), [ids])
  const { phase, progress, skip } = useAnswerStream(answer.question, stream, answer.kind === 'resposta')
  const [hot, setHot] = useState<number[]>([])
  const done = phase === 'pronta'
  const lead = useMemo(() => {
    const tally = new Map<string, number>()
    for (const id of ids) tally.set(messageById.get(id)!.senderId, (tally.get(messageById.get(id)!.senderId) ?? 0) + 1)
    return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0]
  }, [ids])
  const cite = (n: number) => onCite(n === cited ? undefined : n)
  const sourcesTitle = answer.kind === 'resposta' ? 'Fontes' : answer.kind === 'contagem' ? 'Mensagens contadas' : 'Mensagens mais próximas'

  return (
    <div className={`aview aview--${answer.kind} ${ids.length ? 'aview--sources' : ''}`}>
      <article className="aview__answer">
        <header className="aview__head">
          {/* the answer's glass fills from its sources as it is read and written, in the colour of whoever said most; no sources, no liquid */}
          <span className="aview__vessel" aria-hidden>
            <LiquidOrb size={88} level={!lead ? 0.06 : phase === 'lendo' ? 0.14 : 0.14 + progress * 0.7} family={lead ? familyOf(lead) : 'noir'} running={!done && Boolean(lead)} />
          </span>
          {/* the live status takes the date's place, so nothing moves when it finishes */}
          {done ? (
            <p className="t-label aview__when">{answer.askedAt && !stream ? `Perguntado ${formatRelative(answer.askedAt)}` : 'Agora'}</p>
          ) : (
            <StatusLine phase={phase} kind={answer.kind} count={ids.length} onSkip={skip} />
          )}
          <h2 className="aview__q">{answer.question}</h2>
        </header>

        <div className={`aview__body ${phase === 'lendo' ? 'is-waiting' : ''}`}>
          {answer.kind === 'resposta' && (
            <AnswerText segments={answer.segments} numberOf={numberOf} progress={progress} hot={hot} cited={cited} onHot={setHot} onCite={cite} />
          )}
          {answer.kind === 'contagem' && <CountAnswer term={answer.term} ids={answer.messageIds} />}
          {answer.kind === 'proximas' && <p className="aview__near">Nenhuma mensagem responde isso diretamente</p>}
          {answer.kind === 'nao-encontrei' && <NotFound text={answer.text} suggestions={answer.suggestions} />}
        </div>

        {answer.kind === 'resposta' && (
          <footer className={`aview__foot ${done ? '' : 'is-waiting'}`}>
            <CopyButton text={copyText(answer, ids)} />
            <EngineNote />
          </footer>
        )}
      </article>
      {/* sources land while the answer is still being read; beside it when wide, below when narrow */}
      {ids.length > 0 && (
        <aside className="aview__sources">
          <SourceList ids={ids} title={sourcesTitle} hot={hot} cited={cited} arriving={stream && !done} onHot={setHot} onCite={cite} />
        </aside>
      )}
      <div className="aview__follow">
        <AskField onAsk={onAsk} label="Outra pergunta" placeholder={answer.kind === 'nao-encontrei' ? 'Pergunte de outro jeito…' : 'Pergunte mais sobre isso…'} />
      </div>
    </div>
  )
}
