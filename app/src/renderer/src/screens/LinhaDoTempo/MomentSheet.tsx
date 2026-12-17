import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import type { Message } from '../../data/directory'
import { chatName } from '../../data/directory'
import { Orb } from '../../components/Orb/Orb'
import { SignatureFill } from '../../components/Orb/SignatureFill'
import { tone } from '../../components/Orb/families'
import { MessageExcerpt } from '../../components/MessageExcerpt/MessageExcerpt'
import { Icon } from '../../components/Icon/Icon'
import { flight, panelIn, panelOut, takeMorphOrigin } from '../../lib/flip'
import { formatDate } from '../../lib/format'
import { useSidePanel } from '../../lib/sidePanel'
import { momentFamily, type Moment } from './moments'
import { MomentPeople } from './MomentPeople'
import { SheetSection } from '../Pessoas/sheet/SheetSection'
import '../Pessoas/sheet/SheetKit.css'
import './MomentSheet.css'

interface Props {
  moment: Moment
  /** the moment's source messages, by id */
  messages: Map<string, Message>
  prev?: Moment
  next?: Moment
  onGo: (id: string) => void
  onClosed: () => void
}

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })

/** What happened, in the words it was said: the moment's people and its source messages. */
export function MomentSheet({ moment, messages, prev, next, onGo, onClosed }: Props) {
  useSidePanel()
  const family = momentFamily(moment)
  const panel = useRef<HTMLElement>(null)
  const orb = useRef<HTMLSpanElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const anims = useRef<Animation[]>([])
  const opened = useRef(false)
  const closing = useRef(false)

  // enter: the panel slides in once; the orb flies in from the moment that was clicked
  useLayoutEffect(() => {
    closing.current = false
    const list: Animation[] = []
    const origin = takeMorphOrigin(moment.id)
    if (origin && orb.current) list.push(flight(orb.current, origin, orb.current.getBoundingClientRect()))
    if (!opened.current && panel.current) list.push(panelIn(panel.current))
    anims.current = list
    opened.current = true
    heading.current?.focus({ preventScroll: true })
    panel.current?.scrollTo({ top: 0 })
  }, [moment.id])

  // exit is the reverse: mid-flight it turns around, otherwise the orb flies back to its day on the axis
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    const running = anims.current.filter((a) => a.playState === 'running')
    if (running.length) {
      running.forEach((a) => a.reverse())
      running[0].finished.then(onClosed, onClosed)
      return
    }
    const out: Animation[] = []
    if (panel.current) out.push(panelOut(panel.current))
    const target = document.querySelector(`[data-moment="${moment.id}"] .mnode__orb`)?.getBoundingClientRect()
    const track = document.querySelector('.track')?.getBoundingClientRect()
    // only when the moment is in view on the axis
    if (orb.current && target && track && target.right > track.left && target.left < track.right) {
      out.push(flight(orb.current, orb.current.getBoundingClientRect(), target, 250))
    }
    Promise.all(out.map((a) => a.finished)).then(onClosed, onClosed)
  }, [moment.id, onClosed])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.palette') && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  const day = weekday.format(new Date(`${moment.date}T12:00:00`))
  return (
    <aside className="msheet sheet-glass sheet-scroll" ref={panel} aria-label={moment.title} style={{ '--line-color': tone(family, 3) } as CSSProperties}>
      <button type="button" className="msheet__close" aria-label="Fechar" onClick={close}>
        <Icon name="close" />
      </button>
      <header className="msheet__head">
        <span className="msheet__orb" ref={orb}>
          <Orb size={88} glow={tone(family, 2)} lens={false}>
            <SignatureFill seed={moment.id} family={family} kind="memory" />
          </Orb>
        </span>
        <time className="msheet__when" dateTime={moment.date}>
          {day}, {formatDate(moment.date)}
        </time>
        <h2 className="msheet__title" ref={heading} tabIndex={-1}>
          {moment.title}
        </h2>
        <p className="msheet__summary">{moment.summary}</p>
        <p className="msheet__kind">{chatName(moment.chatId)}</p>
      </header>

      {moment.personIds.length > 0 && <MomentPeople personIds={moment.personIds} />}

      <SheetSection title="O que foi dito">
        <div className="msheet__evidence">
          {moment.messageIds.flatMap((id) => messages.get(id) ?? []).map((m) => (
            <MessageExcerpt key={m.id} message={m} showChat={false} />
          ))}
        </div>
      </SheetSection>

      <footer className="msheet__nav">
        {prev ? (
          <button type="button" className="msheet__step" onClick={() => onGo(prev.id)}>
            <span className="msheet__step-dir">Antes</span>
            <span className="msheet__step-title">{prev.title}</span>
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button type="button" className="msheet__step msheet__step--next" onClick={() => onGo(next.id)}>
            <span className="msheet__step-dir">Depois</span>
            <span className="msheet__step-title">{next.title}</span>
          </button>
        )}
      </footer>
    </aside>
  )
}
