import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { UiJoinSuggestion, UiMentioned, UiPerson } from '../../../../../shared/api.ts'
import { useIpc } from '../../../data/useIpc'
import { familyOf } from '../../../components/PersonOrb/PersonOrb'
import { tone } from '../../../components/Orb/families'
import { panelIn, panelOut, takeMorphOrigin } from '../../../lib/flip'
import { siphon, tint } from '../../../lib/siphon'
import { useSidePanel } from '../../../lib/sidePanel'
import { SheetHero } from './SheetHero'
import { PersonStats } from './PersonStats'
import { DecisionNote, MergeCard } from './MergeCard'
import { FactList } from './FactList'
import { About } from './About'
import { RecentMessages } from './RecentMessages'
import { MemoryList } from './MemoryList'
import { SharedChats } from './SharedChats'
import { JoinPicker } from './JoinPicker'
import { MentionLinks, MentionQuestions, usePersonMentions } from '../mentions/PersonMentions'
import { MentionedOwner } from '../mentions/MentionedOwner'
import type { Actions, Decision } from '../actions'
import './SheetKit.css'
import './PersonSheet.css'

interface Props {
  personId: string
  people: Map<string, UiPerson>
  suggestions: UiJoinSuggestion[]
  /** names only talked about, for linking one to this person by hand */
  mentioned: UiMentioned[]
  decisions: Decision[]
  actions: Actions
  onClosed: () => void
}

/** the strand going back is quicker than the one coming in: exits never linger */
const CLOSE_MS = 560
/** the three tones of a person's liquid: light, body, deep */
const liquid = (personId: string): [string, string, string] => {
  const family = familyOf(personId)
  return [tone(family, 1), tone(family, 2), tone(family, 3)]
}

/**
 * Person detail. Composes itself from what is stored for this person: a pending
 * join leads, many facts get the stage, few facts let their latest words speak,
 * empty sections are never rendered.
 */
export function PersonSheet({ personId, people, suggestions, mentioned: names, decisions, actions, onClosed }: Props) {
  useSidePanel()
  const q = useIpc('people:get', [personId], ['data:changed'])
  const mentions = usePersonMentions(personId)
  const detail = q.data
  const panel = useRef<HTMLElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const anims = useRef<Animation[]>([])
  const wasOpen = useRef(false)
  const closing = useRef(false)
  const ready = Boolean(detail)

  // enter: panel slides in once; the colour of the orb that was clicked pours into the sheet's orb
  useLayoutEffect(() => {
    if (!ready) return
    closing.current = false
    const list: Animation[] = []
    const origin = takeMorphOrigin(personId)
    if (origin && hero.current) {
      list.push(siphon(origin, hero.current.getBoundingClientRect(), liquid(personId)))
      tint(hero.current, 'fill')
    }
    if (!wasOpen.current && panel.current) list.push(panelIn(panel.current))
    heading.current?.focus({ preventScroll: true })
    anims.current = list
    wasOpen.current = true
    panel.current?.scrollTo({ top: 0 })
  }, [personId, ready])

  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    const running = anims.current.filter((a) => a.playState === 'running')
    if (running.length) {
      running.forEach((a) => a.reverse())
      running[0].finished.then(onClosed, onClosed)
      return
    }
    const socket = document.querySelector(`[data-node="${personId}"] .gnode__scale`)
    const out: Animation[] = []
    if (panel.current) out.push(panelOut(panel.current))
    // the colour goes back where it came from, and the graph orb takes it up again once the sheet is gone
    if (socket && hero.current) {
      out.push(siphon(hero.current.getBoundingClientRect(), socket.getBoundingClientRect(), liquid(personId), CLOSE_MS))
      tint(hero.current, 'drain', CLOSE_MS)
      // the graph orb takes its colour back as the strand lands; the hold bridges the moment before the
      // graph drops its "open" state, and is let go once the orb's own style is the coloured one again
      const orb = socket.querySelector('.orb')
      if (orb) {
        const back = tint(orb, 'fill', CLOSE_MS, true)
        setTimeout(() => back.cancel(), CLOSE_MS + 600)
      }
    }
    anims.current = out
    Promise.all(out.map((a) => a.finished)).then(onClosed, onClosed)
  }, [personId, onClosed])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.palette') && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  const messages = useMemo(() => new Map(detail?.messages.map((m) => [m.id, m])), [detail])
  if (!detail) {
    return (
      <aside className="psheet sheet-glass sheet-scroll" aria-busy={q.loading} aria-label="Detalhes da pessoa">
        {q.error && <p className="psheet__body">{q.error}</p>}
      </aside>
    )
  }

  const { person, facts, events, recent, participants, about, mentioned } = detail
  const family = familyOf(person.id)
  const lineColor = tone(family, 3)
  const factCount = facts.filter((f) => f.messageIds.some((id) => messages.has(id))).length
  const pending = suggestions
    .filter((s) => s.keep === person.id || s.join === person.id)
    .flatMap((s) => {
      const other = people.get(s.keep === person.id ? s.join : s.keep)
      return other ? [{ s, other }] : []
    })
  const notes = decisions.filter((d) => d.personId === person.id)

  return (
    <aside className="psheet sheet-glass sheet-scroll" ref={panel} aria-label={`Detalhes de ${person.name}`}>
      <SheetHero person={person} mentioned={mentioned} nameHint={about?.nameHint} onClose={close} onRename={(name) => actions.rename(person, name)} orbRef={hero} headingRef={heading} />
      <div className="psheet__body">
        {!mentioned && <PersonStats person={person} />}
        {about && <About text={about.text} messages={about.messageIds.flatMap((id) => messages.get(id) ?? [])} color={lineColor} />}
        {notes.map((d) => (
          <DecisionNote key={d.id} text={d.text} onUndo={() => actions.undo(d)} />
        ))}
        {pending.map(({ s, other }) => (
          <MergeCard key={`${s.keep}|${s.join}`} a={person} b={other} reason={s.reason} onJoin={() => actions.join(person, other)} onDismiss={() => actions.dismiss(person, other, s.pair)} />
        ))}
        {!mentioned && <MentionQuestions person={person} data={mentions} people={people} actions={actions} />}
        {factCount < 2 && recent.length > 0 && <RecentMessages messages={recent} />}
        <FactList facts={facts} messages={messages} color={lineColor} person={person.name} />
        {events.length > 0 && <MemoryList events={events} family={family} />}
        {!mentioned && <SharedChats participants={participants} onSeparate={participants.length > 1 && !person.isSelf ? (id) => actions.separate(person, id) : undefined} />}
        {mentioned && <MentionedOwner mentioned={person} people={people} actions={actions} />}
        {!person.isSelf && !mentioned && <MentionLinks person={person} data={mentions} mentioned={names} actions={actions} />}
        {!person.isSelf && !mentioned && <JoinPicker person={person} people={[...people.values()]} onJoin={(other) => actions.join(person, other)} />}
      </div>
    </aside>
  )
}
