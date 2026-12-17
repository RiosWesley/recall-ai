import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { UiPerson } from '../../../../../shared/api.ts'
import { useIpc } from '../../../data/useIpc'
import { Icon } from '../../../components/Icon/Icon'
import { panelIn, panelOut } from '../../../lib/flip'
import { useSidePanel } from '../../../lib/sidePanel'
import { plural } from '../../../lib/format'
import { DecisionNote } from '../sheet/MergeCard'
import type { Actions, Decision } from '../actions'
import { MentionCard } from './MentionCard'
import { mentionPlace } from './text'
import '../sheet/SheetKit.css'
import '../sheet/PersonSheet.css'
import '../sheet/SheetHero.css'
import './MentionReview.css'

/** where the notes of answers given here are kept */
export const REVIEW_ID = 'citacoes'

interface Props {
  people: Map<string, UiPerson>
  decisions: Decision[]
  actions: Actions
  onClosed: () => void
}

/**
 * The calm place to say who mentioned names are: one question at a time, the weightiest first, the
 * rest waiting below. Nothing here is required; closing leaves everything as it was.
 */
export function MentionReview({ people, decisions, actions, onClosed }: Props) {
  useSidePanel()
  const q = useIpc('mentions:list', [], ['data:changed'])
  const panel = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [current, setCurrent] = useState<string | null>(null)
  const messages = useMemo(() => new Map(q.data?.messages.map((m) => [m.id, m])), [q.data])
  const questions = q.data?.questions ?? []
  const keyOf = (x: { chatId: string; nameKey: string }) => `${x.chatId}|${x.nameKey}`
  const lead = questions.find((x) => keyOf(x) === current) ?? questions[0]
  const rest = questions.filter((x) => x !== lead)
  const notes = decisions.filter((d) => d.personId === REVIEW_ID)

  useLayoutEffect(() => {
    if (panel.current) panelIn(panel.current)
    heading.current?.focus({ preventScroll: true })
  }, [])

  const close = () => {
    if (!panel.current) return onClosed()
    panelOut(panel.current).finished.then(onClosed, onClosed)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.palette') && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <aside className="psheet sheet-glass sheet-scroll mreview" ref={panel} aria-label="Quem é quem nas conversas">
      <header className="mreview__head">
        <div>
          <h2 className="mreview__title" ref={heading} tabIndex={-1}>
            Quem é quem
          </h2>
          <p className="mreview__lede">Nomes citados numa conversa que podem ser alguém das outras. Responder muda de quem são os fatos e os momentos; dá para desfazer.</p>
        </div>
        <button type="button" className="shero__close mreview__close" onClick={close} aria-label="Fechar">
          <Icon name="close" size={18} />
        </button>
      </header>
      <div className="psheet__body">
        {notes.map((d) => (
          <DecisionNote key={d.id} text={d.text} onUndo={() => actions.undo(d)} />
        ))}
        {q.error && <p role="alert">{q.error}</p>}
        {!q.data && !q.error && <p className="mreview__empty">Lendo as citações…</p>}
        {q.data && !lead && <p className="mreview__empty">Nada para confirmar agora. Quando uma conversa nova citar alguém que pode ser de outra, a pergunta aparece aqui.</p>}
        {lead && <MentionCard key={keyOf(lead)} q={lead} messages={messages} people={people} onAnswer={(choice) => (setCurrent(null), actions.answer(lead, choice, REVIEW_ID))} />}
        {rest.length > 0 && (
          <section className="mreview__rest" aria-labelledby="mreview-rest">
            <h3 id="mreview-rest" className="t-label">
              Depois desta, {plural(rest.length, 'outra', 'outras')}
            </h3>
            <ul className="slist slist--links sheet-card">
              {rest.map((x) => (
                <li key={keyOf(x)}>
                  <button type="button" className="mreview__item sheet-row" onClick={() => setCurrent(keyOf(x))}>
                    <span>
                      <strong>{x.name}</strong>, {mentionPlace(x.chatId)}
                    </span>
                    <span className="mreview__stake">{plural(x.stake, 'anotação', 'anotações')}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  )
}
