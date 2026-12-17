// Notes of a chat in the standard of docs/fatos-e-bios.md, as the extract job stores them: how each
// text calls people, the standardising pass that carries an older version's notes forward without
// reading the messages again, and the merge of facts noted twice.
import type { Db } from '../db/open.ts'
import { EngineError, type AiEngine } from '../ai/engine.ts'
import { norm } from '../text.ts'
import { CARRY_FROM } from './versions.ts'
import type { EventDraft, FactDraft } from './enrichment.ts'
import { callName } from './standard/text.ts'
import { planCategory, tidyFact, tidySummary, tidyTitle, type Voice } from './standard/facts.ts'
import { factTwins } from './standard/duplicates.ts'
import { applyStandardized, standardizePrompt, standardizeSchema, type StoredFactNote } from './standard/standardize.ts'
import { standardizeSystem } from './standardPrompts.ts'

export interface ChatVoices {
  /** how texts call the person who exported the chat, when known */
  self: string | null
  /** how texts call a participant, by participant id */
  participant: Map<number, string>
  names: string[]
}

export function chatVoices(db: Db, chatId: number): ChatVoices {
  const rows = db.prepare('SELECT participant_id id, display_name name, is_self FROM participant_person WHERE chat_id = ?').all(chatId) as { id: number; name: string; is_self: number }[]
  const all = rows.map((r) => r.name)
  const participant = new Map(rows.map((r) => [r.id, callName(r.name, all)]))
  const selfRow = rows.find((r) => r.is_self)
  return { self: selfRow ? participant.get(selfRow.id)! : null, participant, names: [...participant.values()] }
}

const voiceFor = (v: ChatVoices, participantId: number | null, subject: string | null): Voice => ({
  subject: participantId !== null ? (v.participant.get(participantId) ?? null) : subject,
  self: v.self,
})

/** Freshly extracted notes, tidied by code (the prompt already asked for the standard). */
export function tidyExtraction(x: { facts: FactDraft[]; events: EventDraft[] }, v: ChatVoices) {
  return {
    facts: x.facts.map((f) => {
      const voice = voiceFor(v, f.participantId, f.subject)
      const text = tidyFact(f.text, voice)
      return { ...f, text, category: planCategory(text, f.category, voice.subject) }
    }),
    events: x.events.map((e) => ({ ...e, title: tidyTitle(e.title, v.self), summary: tidySummary(e.summary, v.self) })),
  }
}

/** The older version this piece's notes can be carried from: same messages read, by a version the pass accepts. */
export function carrySource(db: Db, chatId: number, period: string, input: string, version: number): number | null {
  const found = db
    .prepare('SELECT max(version) FROM extraction_runs WHERE chat_id = ? AND period = ? AND input_sha1 = ? AND version >= ? AND version < ?')
    .pluck()
    .get(chatId, period, input, CARRY_FROM.extract, version) as number | null
  return found ?? null
}

interface OldFact {
  id: number
  participant_id: number | null
  subject: string | null
  model: string
  text: string
  category: string | null
  importance: number | null
  at: string | null
  source_message_ids: string
}

interface OldEvent {
  id: number
  model: string
  date: string
  title: string
  summary: string
  people: string | null
  importance: number | null
  source_message_ids: string
}

/**
 * Brings one piece's notes from version `from` to `to` through the standardising prompt, in one
 * transaction, so a stopped job resumes at the next piece. With `from === to` it standardises notes
 * just extracted. Returns how many rewrites were refused.
 */
export async function carryPiece(db: Db, engine: AiEngine, chatId: number, chat: string, period: string, input: string, from: number, to: number, v: ChatVoices) {
  const facts = db.prepare('SELECT * FROM facts WHERE chat_id = ? AND period = ? AND version = ? ORDER BY id').all(chatId, period, from) as OldFact[]
  const events = db.prepare('SELECT * FROM events WHERE chat_id = ? AND period = ? AND version = ? ORDER BY id').all(chatId, period, from) as OldEvent[]
  const notes: StoredFactNote[] = facts.map((f) => ({ id: f.id, about: voiceFor(v, f.participant_id, f.subject).subject ?? f.subject ?? '', category: f.category ?? 'outro', text: f.text }))
  const eventNotes = events.map((e) => ({ id: e.id, date: e.date, title: e.title, summary: e.summary }))
  let out: unknown = null
  if (notes.length || eventNotes.length) {
    try {
      out = await engine.generateStructured({ system: standardizeSystem(v.self), prompt: standardizePrompt(chat, notes, eventNotes), schema: standardizeSchema, purpose: 'extracao' })
    } catch (err) {
      // a reply that is not usable leaves the notes to code alone; anything else (network, quota) stops the job
      if (!(err instanceof EngineError && err.code === 'bad-output')) throw err
    }
  }
  const byId = new Map(facts.map((f) => [f.id, f]))
  const std = applyStandardized(out, notes, eventNotes, (n) => voiceFor(v, byId.get(n.id)!.participant_id, byId.get(n.id)!.subject), v.self, v.names)
  const fact = db.prepare('INSERT INTO facts (chat_id, participant_id, subject, period, version, model, text, category, importance, at, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  const event = db.prepare('INSERT INTO events (chat_id, period, version, model, date, title, summary, people, importance, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  db.transaction(() => {
    db.prepare('DELETE FROM facts WHERE chat_id = ? AND period = ? AND version = ?').run(chatId, period, to)
    db.prepare('DELETE FROM events WHERE chat_id = ? AND period = ? AND version = ?').run(chatId, period, to)
    for (const f of facts) {
      const s = std.facts.get(f.id)!
      fact.run(chatId, f.participant_id, f.subject, period, to, f.model, s.text, s.category, f.importance, f.at, f.source_message_ids)
    }
    for (const e of events) {
      const s = std.events.get(e.id)!
      event.run(chatId, period, to, e.model, e.date, s.title, s.summary, e.people, e.importance, e.source_message_ids)
    }
    db.prepare('INSERT OR REPLACE INTO extraction_runs (chat_id, period, version, input_sha1) VALUES (?, ?, ?, ?)').run(chatId, period, to, input)
  })()
  return std.refused
}

/** Facts noted twice about the same person in the chat become one row, keeping the messages of all copies. */
export function mergeFactTwins(db: Db, chatId: number, version: number) {
  const rows = db
    .prepare(
      `SELECT id, participant_id, subject, period, text, coalesce(category, 'outro') category, coalesce(importance, 2) importance, coalesce(at, '') at, source_message_ids
       FROM facts WHERE chat_id = ? AND version = ?`,
    )
    .all(chatId, version) as { id: number; participant_id: number | null; subject: string | null; period: string; text: string; category: string; importance: number; at: string; source_message_ids: string }[]
  const merges = factTwins(
    rows.map((r) => ({
      id: r.id,
      owner: r.participant_id !== null ? `p${r.participant_id}` : `n:${norm(r.subject ?? '')}`,
      period: r.period,
      text: r.text,
      category: r.category,
      importance: r.importance,
      at: r.at,
      messageIds: JSON.parse(r.source_message_ids) as number[],
    })),
  )
  const textOf = new Map(rows.map((r) => [r.id, r.text]))
  db.transaction(() => {
    for (const m of merges) {
      db.prepare('UPDATE facts SET text = ?, category = ?, importance = ?, at = ?, source_message_ids = ? WHERE id = ?').run(m.text, m.category, m.importance, m.at || null, JSON.stringify(m.messageIds), m.keep)
      // the meaning vector was made from the old wording
      if (textOf.get(m.keep) !== m.text) db.prepare("DELETE FROM memory_vectors WHERE kind = 'fact' AND item_id = ?").run(m.keep)
      db.prepare('DELETE FROM facts WHERE id IN (SELECT value FROM json_each(?))').run(JSON.stringify(m.drop))
    }
  })()
  return merges.reduce((n, m) => n + m.drop.length, 0)
}
