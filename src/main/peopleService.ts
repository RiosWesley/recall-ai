// Pessoas, Linha do tempo and Perguntar history over IPC. Reads stored data only: no engine calls.
import type { Db } from '../core/db/open.ts'
import { identityOf, listPeople, personFilter, type PersonRow } from '../core/people/identity.ts'
import { dismissPair, joinPeople, namePerson, separate, suggestJoins, undismissPair, undoJoin } from '../core/people/joins.ts'
import { aboutOf, listEvents, listMentioned, mentionedFacts, personFacts, type StoredEvent, type StoredFact } from '../core/people/derived.ts'
import { filterSql } from '../core/search/filters.ts'
import { listAsked } from '../core/search/history.ts'
import type { Api, UiAnswer, UiEvent, UiFact, UiPerson } from '../shared/api.ts'
import { MESSAGE_COLUMNS, messagesByIds, toUiMessage, type MessageRow } from './convert.ts'
import { messagesThisWeek, recentChanges } from './home.ts'
import { personPhoto, photoLinks } from './sync/photoLinks.ts'

type Handlers = { [C in keyof Api]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> }
type PeopleChannels = 'people:list' | 'people:get' | 'people:join' | 'people:undoJoin' | 'people:separate' | 'people:name' | 'people:dismiss' | 'people:undismiss' | 'timeline:get' | 'timeline:monthly' | 'asked:list' | 'home:get'

const num = (id: string) => Number(id.replace(/^p/, ''))

const toUiPerson = (p: PersonRow): UiPerson => ({
  id: p.key,
  name: p.name,
  isSelf: p.isSelf,
  participantIds: p.participantIds.map((id) => `p${id}`),
  chatIds: p.chatIds.map(String),
  messages: p.messages,
  scoped: p.scoped,
  first: p.first,
  last: p.last,
})

const toUiEvent = (e: StoredEvent): UiEvent => ({
  id: String(e.id),
  chatId: String(e.chatId),
  date: e.date,
  title: e.title,
  summary: e.summary,
  messageIds: e.messageIds.map(String),
  personIds: e.personKeys,
  importance: e.importance,
})

// minor facts stay stored (questions can still find them) but are not listed
const toUiFacts = (facts: StoredFact[]): UiFact[] =>
  facts
    .filter((f) => f.importance >= 2)
    .map((f) => ({ id: String(f.id), chatId: String(f.chatId), text: f.text, messageIds: f.messageIds.map(String), at: f.at, category: f.category, replacedBy: f.replacedBy === null ? null : String(f.replacedBy) }))

/** Minor events stay stored for questions; the screens show what is worth a place in time. */
const shownEvents = (db: Db) => listEvents(db).filter((e) => e.importance >= 2)

const toUiAbout = (a: ReturnType<typeof aboutOf>) => (a ? { text: a.text, messageIds: a.messageIds.map(String), nameHint: a.nameHint } : null)

/** A mentioned person needs a few facts before it is worth a place on screen. */
const MENTIONED_MIN = 2

/** `changed` tells every window that names or people moved, so the directory reloads. */
export function createPeopleService(db: Db, changed: () => void): Pick<Handlers, PeopleChannels> {
  const after = <T>(r: T) => (changed(), r)
  return {
    'people:list'(scope) {
      const photos = photoLinks(db)
      const people = listPeople(db, { since: scope.since, chatId: scope.chatId ? Number(scope.chatId) : undefined }).map((p) => ({ ...toUiPerson(p), photo: personPhoto(photos, p.participantIds) }))
      const mentioned = listMentioned(db)
        .filter((m) => m.facts >= MENTIONED_MIN)
        .map((m) => ({ id: m.key, name: m.name, facts: m.facts }))
      return { people, suggestions: suggestJoins(db), mentioned }
    },

    'people:get'(personId) {
      if (personId.startsWith('n:')) {
        const m = listMentioned(db).find((x) => x.key === personId)
        if (!m) return null
        const facts = mentionedFacts(db, m.key)
        const about = aboutOf(db, m.key)
        return {
          person: { id: m.key, name: m.name, isSelf: false, participantIds: [], chatIds: m.chatIds.map(String), messages: 0, scoped: 0, first: null, last: null },
          mentioned: true,
          about: toUiAbout(about),
          participants: [],
          facts: toUiFacts(facts),
          events: [],
          recent: [],
          messages: messagesByIds(db, [...facts.flatMap((f) => f.messageIds), ...(about?.messageIds ?? [])]),
        }
      }
      const id = identityOf(db, personId)
      if (!id) return null
      const person = listPeople(db).find((p) => p.key === id.key)!
      const participants = db
        .prepare(
          `SELECT v.participant_id, v.chat_id, v.display_name, count(m.id) n, max(m.at) last
           FROM participant_person v LEFT JOIN messages m ON m.participant_id = v.participant_id
           WHERE v.person_key = ? GROUP BY v.participant_id ORDER BY n DESC`,
        )
        .all(id.key) as { participant_id: number; chat_id: number; display_name: string; n: number; last: string | null }[]
      const facts = personFacts(db, id.key)
      const about = aboutOf(db, id.key)
      const events = shownEvents(db).filter((e) => e.personKeys.includes(id.key)).reverse()
      const recent = db
        .prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE participant_id IN (SELECT value FROM json_each(?)) AND kind = 'text' ORDER BY at DESC, ord DESC LIMIT 3`)
        .all(JSON.stringify(id.participantIds)) as MessageRow[]
      return {
        person: { ...toUiPerson(person), photo: personPhoto(photoLinks(db), person.participantIds) },
        participants: participants.map((p) => ({ id: `p${p.participant_id}`, chatId: String(p.chat_id), name: p.display_name, messages: p.n, lastAt: p.last })),
        mentioned: false,
        about: toUiAbout(about),
        facts: toUiFacts(facts),
        events: events.map(toUiEvent),
        recent: recent.map(toUiMessage),
        messages: messagesByIds(db, [...facts.flatMap((f) => f.messageIds), ...events.flatMap((e) => e.messageIds), ...(about?.messageIds ?? [])]),
      }
    },

    'people:join'(keep, join) {
      const r = joinPeople(db, keep, join)
      return after({ personId: r.key, undo: r.undo })
    },
    'people:undoJoin': (undo) => after(undoJoin(db, undo)),
    'people:separate': (participantId) => after(separate(db, num(participantId))),
    'people:name': (personId, name) => after(namePerson(db, personId, name)),
    'people:dismiss': (pair) => after(dismissPair(db, pair)),
    'people:undismiss': (pair) => after(undismissPair(db, pair)),

    'timeline:get'() {
      const events = shownEvents(db)
      return {
        events: events.map(toUiEvent),
        monthly: db.prepare('SELECT substr(at, 1, 7) month, count(*) count FROM messages GROUP BY month ORDER BY month').all() as { month: string; count: number }[],
        messages: messagesByIds(db, events.flatMap((e) => e.messageIds)),
      }
    },

    'timeline:monthly'(personId) {
      const f = filterSql(db, personFilter(db, personId))
      return db.prepare(`SELECT substr(m.at, 1, 7) month, count(*) count FROM messages m WHERE 1 = 1 ${f.where} GROUP BY month ORDER BY month`).all(...f.params) as {
        month: string
        count: number
      }[]
    },

    'asked:list': () => listAsked<UiAnswer>(db),

    'home:get'(today) {
      const keys = listPeople(db).map((p) => p.key)
      return {
        about: keys.flatMap((key) => {
          const a = aboutOf(db, key)
          return a ? [{ personId: key, text: a.text, nameHint: a.nameHint }] : []
        }),
        changes: recentChanges(keys.map((key) => ({ personId: key, facts: toUiFacts(personFacts(db, key)) }))),
        onThisDay: messagesThisWeek(db, today),
      }
    },
  }
}
