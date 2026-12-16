// Pessoas, Linha do tempo and Perguntar history over IPC. Reads stored data only: no engine calls.
import type { Db } from '../core/db/open.ts'
import { identityOf, listPeople, personFilter, type PersonRow } from '../core/people/identity.ts'
import { dismissPair, joinPeople, namePerson, separate, suggestJoins, undismissPair, undoJoin } from '../core/people/joins.ts'
import { listEvents, personFacts, type StoredEvent } from '../core/people/derived.ts'
import { filterSql } from '../core/search/filters.ts'
import { listAsked } from '../core/search/history.ts'
import type { Api, UiAnswer, UiEvent, UiPerson } from '../shared/api.ts'
import { MESSAGE_COLUMNS, messagesByIds, toUiMessage, type MessageRow } from './convert.ts'

type Handlers = { [C in keyof Api]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> }
type PeopleChannels = 'people:list' | 'people:get' | 'people:join' | 'people:undoJoin' | 'people:separate' | 'people:name' | 'people:dismiss' | 'people:undismiss' | 'timeline:get' | 'timeline:monthly' | 'asked:list'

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
})

/** `changed` tells every window that names or people moved, so the directory reloads. */
export function createPeopleService(db: Db, changed: () => void): Pick<Handlers, PeopleChannels> {
  const after = <T>(r: T) => (changed(), r)
  return {
    'people:list'(scope) {
      const people = listPeople(db, { since: scope.since, chatId: scope.chatId ? Number(scope.chatId) : undefined }).map(toUiPerson)
      return { people, suggestions: suggestJoins(db) }
    },

    'people:get'(personId) {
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
      const events = listEvents(db).filter((e) => e.personKeys.includes(id.key)).reverse()
      const recent = db
        .prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE participant_id IN (SELECT value FROM json_each(?)) AND kind = 'text' ORDER BY at DESC, ord DESC LIMIT 3`)
        .all(JSON.stringify(id.participantIds)) as MessageRow[]
      return {
        person: toUiPerson(person),
        participants: participants.map((p) => ({ id: `p${p.participant_id}`, chatId: String(p.chat_id), name: p.display_name, messages: p.n, lastAt: p.last })),
        facts: facts.map((f) => ({ id: String(f.id), chatId: String(f.chatId), text: f.text, messageIds: f.messageIds.map(String) })),
        events: events.map(toUiEvent),
        recent: recent.map(toUiMessage),
        messages: messagesByIds(db, [...facts.flatMap((f) => f.messageIds), ...events.flatMap((e) => e.messageIds)]),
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
      const events = listEvents(db)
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
  }
}
