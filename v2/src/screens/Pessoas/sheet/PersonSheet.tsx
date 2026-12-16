import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { data, personById, type Chat, type Message } from '../../../fixtures/index.ts'
import { personStats } from '../../../fixtures/derive.ts'
import { familyOf } from '../../../components/PersonOrb/PersonOrb'
import { tone } from '../../../components/Orb/families'
import { firstName } from '../../../lib/format'
import { flight, panelIn, panelOut, takeMorphOrigin } from '../../../lib/flip'
import { SheetHero } from './SheetHero'
import { PersonStats } from './PersonStats'
import { MergeCard, type MergeDecision } from './MergeCard'
import { FactList } from './FactList'
import { RecentMessages } from './RecentMessages'
import { MemoryList } from './MemoryList'
import { SharedChats } from './SharedChats'
import './PersonSheet.css'

interface Props {
  personId: string
  /** person ids merged into this one (accepted merges) */
  aliases: string[]
  messages: Message[]
  chats: Chat[]
  decisions: Record<string, MergeDecision>
  onDecide: (mergeId: string, d: MergeDecision) => void
  onClosed: () => void
}

/**
 * Person detail. Composes itself from what exists for this person: a pending
 * merge leads, many facts get the stage, few facts let their latest words speak,
 * empty sections are never rendered.
 */
export function PersonSheet({ personId, aliases, messages, chats, decisions, onDecide, onClosed }: Props) {
  const person = personById.get(personId)!
  const family = familyOf(personId)
  const panel = useRef<HTMLElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const anims = useRef<Animation[]>([])
  const wasOpen = useRef(false)
  const closing = useRef(false)

  // enter: panel slides in once; the orb flows in from wherever it was clicked
  useLayoutEffect(() => {
    closing.current = false
    const list: Animation[] = []
    const origin = takeMorphOrigin(personId)
    // measure the destination before the panel starts sliding
    if (origin && hero.current) list.push(flight(hero.current, origin, hero.current.getBoundingClientRect()))
    if (!wasOpen.current && panel.current) list.push(panelIn(panel.current))
    heading.current?.focus({ preventScroll: true })
    anims.current = list
    wasOpen.current = true
    panel.current?.scrollTo({ top: 0 })
  }, [personId])

  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    const running = anims.current.filter((a) => a.playState === 'running')
    if (running.length) {
      // interrupted mid-flight: reverse from the current position
      running.forEach((a) => a.reverse())
      running[0].finished.then(onClosed, onClosed)
      return
    }
    const socket = document.querySelector(`[data-node="${personId}"] .gnode__scale`)
    const out: Animation[] = []
    if (panel.current) out.push(panelOut(panel.current))
    if (socket && hero.current) out.push(flight(hero.current, hero.current.getBoundingClientRect(), socket.getBoundingClientRect(), 250))
    anims.current = out
    Promise.all(out.map((a) => a.finished)).then(onClosed, onClosed)
  }, [personId, onClosed])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.palette') && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  const ids = useMemo(() => [personId, ...aliases], [personId, aliases])
  const stats = useMemo(() => personStats(personId, messages, chats), [personId, messages, chats])
  const facts = data.facts.filter((f) => ids.includes(f.personId))
  const events = data.timeline.filter((e) => e.personIds.some((p) => ids.includes(p))).sort((a, b) => b.date.localeCompare(a.date))
  const shared = chats.filter((c) => stats.sharedChatIds.includes(c.id))
  const recent = messages.filter((m) => m.senderId === personId).slice(-3).reverse()
  const merges = data.merges.filter((m) => m.personIds.some((p) => ids.includes(p)))
  const strongMerges = merges.filter((m) => m.confidence >= 0.5)
  const weakMerges = merges.filter((m) => m.confidence < 0.5)
  const name = firstName(person.name)
  const lineColor = tone(family, 3)

  return (
    <aside className="psheet" ref={panel} aria-label={`Detalhes de ${person.name}`}>
      <SheetHero person={person} onClose={close} orbRef={hero} headingRef={heading} />
      <div className="psheet__body">
        <PersonStats stats={stats} />
        {strongMerges.map((m) => (
          <MergeCard key={m.id} merge={m} decision={decisions[m.id]} onDecide={(d) => onDecide(m.id, d)} />
        ))}
        {facts.length >= 2 && <FactList facts={facts} color={lineColor} />}
        {facts.length < 2 && recent.length > 0 && <RecentMessages messages={recent} />}
        {facts.length === 1 && <FactList facts={facts} color={lineColor} />}
        {events.length > 0 && <MemoryList events={events} family={family} />}
        {shared.length > 0 && <SharedChats personId={personId} firstName={name} chats={shared} messages={messages} />}
        {weakMerges.map((m) => (
          <MergeCard key={m.id} merge={m} decision={decisions[m.id]} onDecide={(d) => onDecide(m.id, d)} />
        ))}
      </div>
    </aside>
  )
}
