import { useMemo, useState } from 'react'
import { chatName, senderName } from '../../data/directory'
import { formatDateTime, formatRelative } from '../../lib/format'
import { known, plainText, sourcesOf, type Answer } from './answers'
import { useAsk } from './useAsk'
import { StatusLine } from './StatusLine'
import { AnswerText } from './AnswerText'
import { CountAnswer } from './CountAnswer'
import { NotFound } from './NotFound'
import { SourceList } from './SourceList'
import { CopyButton } from './CopyButton'
import { EngineNote } from './EngineNote'
import { AskField } from './AskField'
import { LiquidOrb } from '../../components/Orb/LiquidOrb'
import { familyOf, photoOf } from '../../components/PersonOrb/PersonOrb'
import { OtherWay } from '../../components/OtherWay/OtherWay'
import { messageText } from '../../lib/mediaText'
import './AnswerView.css'

interface Props {
  question: string
  cited?: number
  onCite: (n: number | undefined) => void
  onAsk: (q: string) => void
}

/** A count can cover thousands of messages; the list shows the first ones, the number says all. */
const MAX_SOURCES = 40

/** Answer text with [n] markers, then the sources, so a pasted answer stays checkable. */
function copyText(a: Answer, ids: string[]): string {
  if (a.kind !== 'resposta') return plainText(a)
  const num = new Map(ids.map((id, i) => [id, i + 1]))
  const body = a.segments.map((s) => `${s.text}${s.cites.map((c) => `[${num.get(c)}]`).join('')}`).join('')
  const refs = ids.map((id, i) => {
    const m = known.get(id)
    return m ? `[${i + 1}] ${senderName(m.senderId)}, ${chatName(m.chatId)}, ${formatDateTime(m.at)}: “${messageText(m)}”` : `[${i + 1}]`
  })
  return `${a.question}\n\n${body}\n\n${refs.join('\n')}`
}

/** Why there is no written answer, said plainly; the closest messages follow. */
const NEAR_NOTE: Record<Extract<Answer, { kind: 'proximas' }>['reason'], string> = {
  'sem-chave': 'Com o motor de IA esperando a chave ou o download (Ajustes), o Recall não escreve respostas. Estas são as mensagens mais próximas da pergunta.',
  'sem-resposta': 'Nenhuma mensagem responde isso diretamente. Estas são as mais próximas.',
  erro: 'Não deu para escrever a resposta agora. Estas são as mensagens mais próximas.',
}

/** The question, the answer clause by clause with numbered citations, and its sources beside (wide) or below (narrow). */
export function AnswerView({ question, cited, onCite, onAsk }: Props) {
  const { phase, reading, draft, answer, error } = useAsk(question)
  const ids = useMemo(() => (answer ? sourcesOf(answer).slice(0, MAX_SOURCES) : []), [answer])
  const numberOf = useMemo(() => new Map(ids.map((id, i) => [id, i + 1])), [ids])
  const [hot, setHot] = useState<number[]>([])
  const done = phase === 'pronta'
  // not memoised: the cited messages of a saved answer arrive after the ids, and the glass must take their colour then
  const lead = (() => {
    const tally = new Map<string, number>()
    for (const id of ids) {
      const who = known.get(id)?.senderId
      if (who) tally.set(who, (tally.get(who) ?? 0) + 1)
    }
    return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0]
  })()
  const cite = (n: number) => onCite(n === cited ? undefined : n)
  const kind = answer?.kind ?? 'resposta'
  const sourcesTitle = kind === 'resposta' ? 'Fontes' : kind === 'contagem' ? 'Mensagens contadas' : 'Mensagens mais próximas'
  const level = !done ? (phase === 'lendo' ? 0.14 : 0.5) : lead ? 0.84 : 0.06

  return (
    <div className={`aview aview--${kind} ${ids.length ? 'aview--sources' : ''}`}>
      <article className="aview__answer">
        <header className="aview__head">
          {/* the answer's glass fills as it is read and written, in the colour of whoever said most; no sources, no liquid */}
          <span className="aview__vessel" aria-hidden>
            <LiquidOrb size={88} level={level} family={lead ? familyOf(lead) : 'noir'} photo={lead ? photoOf(lead) : null} running={!done} />
          </span>
          {done ? <p className="t-label aview__when">{answer ? `Perguntado ${formatRelative(answer.askedAt)}` : 'Agora'}</p> : <StatusLine phase={phase} reading={reading} />}
          <h2 className="aview__q">{question}</h2>
        </header>

        <div className={`aview__body ${phase === 'lendo' ? 'is-waiting' : ''}`}>
          {!done && draft && <p className="atext">{draft}</p>}
          {error && (
            <p className="aview__near" role="alert">
              Não deu para responder: {error}
            </p>
          )}
          {answer?.kind === 'resposta' && <AnswerText segments={answer.segments} numberOf={numberOf} progress={1} hot={hot} cited={cited} onHot={setHot} onCite={cite} />}
          {answer?.kind === 'contagem' && <CountAnswer term={answer.term} ids={answer.messageIds} />}
          {answer?.kind === 'proximas' && <p className="aview__near">{NEAR_NOTE[answer.reason]}</p>}
          {answer?.kind === 'nao-encontrei' && <NotFound terms={answer.terms} />}
        </div>

        {answer?.kind === 'resposta' && (
          <footer className="aview__foot">
            <CopyButton text={copyText(answer, ids)} />
            <EngineNote />
          </footer>
        )}
      </article>
      {ids.length > 0 && (
        <aside className="aview__sources">
          <SourceList ids={ids} title={sourcesTitle} question={question} hot={hot} cited={cited} arriving={false} onHot={setHot} />
        </aside>
      )}
      <div className="aview__follow">
        {/* each question is answered from scratch: say so, or the field reads as a reply box */}
        <p className="aview__follow-note">
          <strong>Outra pergunta</strong>
          Cada pergunta começa do zero, sem lembrar desta. Escreva a pergunta inteira.
        </p>
        <AskField onAsk={onAsk} label="Outra pergunta" placeholder={kind === 'nao-encontrei' ? 'Pergunte de outro jeito…' : 'Faça uma pergunta nova…'} />
        {done && <OtherWay lead="Quer ler tudo o que foi escrito sobre isso?" action="Buscar as mensagens" icon="search" to={`/buscar?q=${encodeURIComponent(question)}`} />}
      </div>
    </div>
  )
}
