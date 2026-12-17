import { useMemo } from 'react'
import { chats, useDirectory } from '../../data/directory'
import { setMorphOrigin } from '../../lib/flip'
import { navigate } from '../../router/useHashRoute'
import { Activity } from './Activity'
import { Changes } from './Changes'
import { ChatList } from './ChatList'
import { EventList } from './EventList'
import { FeaturedMemory } from './FeaturedMemory'
import { HomeHero } from './HomeHero'
import { HomeNotices } from './HomeNotices'
import { HomeSection } from './HomeSection'
import { InicioEmpty } from './InicioEmpty'
import { MemoryMessages } from './MemoryMessages'
import { PeopleCluster } from './PeopleCluster'
import { PeopleList } from './PeopleList'
import { suggestQuestions } from './model'
import { useHomeData } from './useHomeData'
import './InicioScreen.css'

/** how many rows each list shows before its "ver tudo" link takes over */
const SHOWN = { upcoming: 3, past: 5, changes: 4, people: 5, asked: 3 }

/** Route: #/inicio. Built only from what is stored: people, their counts, events, facts, messages, imports, past questions. */
export function InicioScreen() {
  useDirectory()
  if (!chats.length) return <InicioEmpty />
  return <InicioHome />
}

function openPerson(id: string, orb: Element | null) {
  setMorphOrigin(id, orb)
  navigate(`/pessoas/${id}`)
}

function InicioHome() {
  const home = useHomeData()
  const { people, events, remembered, bare } = home

  // the person of the day: someone in a moment from this week in an earlier year, else whoever writes most lately
  const lead = people.find((p) => remembered.some((r) => r.event.personIds.includes(p.id))) ?? people[0]
  const cluster = useMemo(() => (lead ? [lead, ...people.filter((p) => p !== lead)] : people), [lead, people])
  const suggested = useMemo(
    () =>
      suggestQuestions({
        people: people.map((p) => p.name),
        upcoming: events.upcoming.map((e) => e.title),
        past: events.past.map((e) => e.title),
        groups: chats.filter((c) => c.kind === 'grupo').map((c) => c.name),
      }),
    [people, events],
  )
  const pending = home.suggestions[0]
  const a = pending && home.everyone.find((p) => p.id === pending.keep)
  const b = pending && home.everyone.find((p) => p.id === pending.join)
  const notices = <HomeNotices jobs={home.jobs} engine={home.overview?.engine} bare={home.ready && bare} merge={a && b ? { a, b, more: home.suggestions.length - 1 } : undefined} />

  return (
    <div className="inicio">
      <div className="inicio__inner">
        <section className="inicio__hero" aria-label="Início">
          <HomeHero peopleCount={people.length} suggested={suggested} asked={home.asked.slice(0, SHOWN.asked).map((q) => q.question)} />
          {lead && <PeopleCluster people={cluster} selectedId={lead.id} onOpen={openPerson} />}
        </section>

        <div className="inicio__columns">
          <div className="inicio__col">
            {bare && notices}
            {remembered.length > 0 ? (
              <FeaturedMemory remembered={remembered[0]} messages={home.eventMessages} also={remembered.slice(1, 4)} />
            ) : (
              home.onThisDay.length > 0 && <MemoryMessages messages={home.onThisDay} />
            )}
            {events.past.length > 0 && (
              <HomeSection title="Aconteceu há pouco" link={{ href: '#/linha-do-tempo', label: 'Linha do tempo' }}>
                <EventList events={events.past.slice(0, SHOWN.past)} tense="behind" />
              </HomeSection>
            )}
            {home.changes.length > 0 && <Changes changes={home.changes.slice(0, SHOWN.changes)} />}
          </div>

          <div className="inicio__col">
            {events.upcoming.length > 0 && (
              <HomeSection title="Em breve" note={events.upcoming.length > SHOWN.upcoming ? `${SHOWN.upcoming} de ${events.upcoming.length}` : undefined}>
                <EventList events={events.upcoming.slice(0, SHOWN.upcoming)} tense="ahead" />
              </HomeSection>
            )}
            {people.length > 0 && <PeopleList people={people.slice(0, SHOWN.people)} total={people.length} about={home.about} />}
            <Activity monthly={home.monthly} />
            <ChatList lastImport={home.lastImport} />
            {!bare && notices}
          </div>
        </div>
      </div>
    </div>
  )
}
