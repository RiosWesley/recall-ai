// Schemas for the enrichment calls and the code that checks what comes back.
// Anything citing a message outside its input is dropped: nothing is kept without evidence.
import { EngineError, type JsonSchema } from '../ai/engine.ts'
import { norm, terms } from '../text.ts'

export const CATEGORIES = ['trabalho', 'estudo', 'dinheiro', 'projeto', 'saude', 'relacionamento', 'familia', 'moradia', 'posse', 'plano', 'contato', 'gosto', 'outro'] as const
export type Category = (typeof CATEGORIES)[number]

const ids: JsonSchema = { type: 'array', items: { type: 'integer' } }
const importance: JsonSchema = { type: 'integer', description: '3 marcante, 2 útil, 1 menor' }

export const summarySchema: JsonSchema = {
  type: 'object',
  properties: { summary: { type: 'string' }, message_ids: ids },
  required: ['summary', 'message_ids'],
}

export const extractSchema: JsonSchema = {
  type: 'object',
  properties: {
    facts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          about: { type: 'string', description: 'participante exatamente como na lista, ou o nome da pessoa mencionada' },
          text: { type: 'string' },
          category: { type: 'string', enum: [...CATEGORIES] },
          importance,
          message_ids: ids,
        },
        required: ['about', 'text', 'category', 'importance', 'message_ids'],
      },
    },
    events: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'AAAA-MM-DD, o dia em que aconteceu ou vai acontecer' },
          title: { type: 'string' },
          summary: { type: 'string' },
          people: { type: 'array', items: { type: 'string' } },
          importance,
          message_ids: ids,
        },
        required: ['date', 'title', 'summary', 'people', 'importance', 'message_ids'],
      },
    },
  },
  required: ['facts', 'events'],
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
const validIds = (x: unknown, allowed: Set<number>) => (Array.isArray(x) ? [...new Set(x.filter((n): n is number => Number.isInteger(n) && allowed.has(n)))] : [])
const level = (x: unknown) => (x === 1 || x === 2 || x === 3 ? x : 2)

/** A long unbroken run of letters and digits is a key, token or hash: never stored. */
const SECRET = /[A-Za-z0-9_\-+/=]{24,}/
/** A broken escape like "est%e1gio" means the model mangled the text. */
const MANGLED = /%[0-9a-f]{2}/i
const NOT_A_PERSON = new Set(
  'ele ela eles elas alguem ninguem pessoa pessoas cara mulher homem amigo amiga todos todo mundo nos a gente claude claudio gemini chatgpt gpt copilot cursor ia'.split(' '),
)
/** A short number next to one of these words is a verification code, PIN or numeric password. */
const CODE_WORD = /c[oó]digo|senha|token|\bpin\b|\botp\b|verifica[cç][aã]o/i
const CODE = /\b(?!(?:19|20)\d\d\b)\d{4,8}\b/g
const sentences = (text: string) => text.split(/(?<=[.!?])\s+/)
const hasCode = (text: string) => sentences(text).some((s) => CODE_WORD.test(s) && (s.match(CODE)?.length ?? 0) > 0)
/** Takes verification codes and numeric passwords out of a text that is otherwise worth keeping. */
export const redact = (text: string) =>
  sentences(text)
    .map((s) => (CODE_WORD.test(s) ? s.replace(CODE, '(omitido)') : s))
    .join(' ')

const clean = (text: string) => !!text && !SECRET.test(text) && !MANGLED.test(text) && !hasCode(text)

export function validateSummary(out: unknown, allowed: Set<number>) {
  const summary = redact(isObj(out) ? str(out.summary) : '')
  const messageIds = isObj(out) ? validIds(out.message_ids, allowed) : []
  // no grounded summary is better than an ungrounded one
  if (!clean(summary) || !messageIds.length) throw new EngineError('Resumo sem mensagens de origem válidas.', 'bad-output')
  return { summary, messageIds }
}

/** Matches the name the model wrote to a participant: exactly, then ignoring case and accents, then by a first name only one of them has. */
export function matchParticipant(about: string, participants: Map<string, number>): number | undefined {
  const exact = participants.get(about)
  if (exact !== undefined) return exact
  const key = norm(about)
  const same = [...participants].filter(([name]) => norm(name) === key)
  if (same.length === 1) return same[0][1]
  const first = [...participants].filter(([name]) => norm(name).split(/\s+/)[0] === key.split(/\s+/)[0])
  return key.split(/\s+/).length === 1 && first.length === 1 ? first[0][1] : undefined
}

export interface FactDraft {
  /** null when the fact is about someone only mentioned: `subject` has the name */
  participantId: number | null
  subject: string | null
  text: string
  category: Category
  importance: number
  messageIds: number[]
}

export interface EventDraft {
  date: string
  title: string
  summary: string
  people: string[]
  importance: number
  messageIds: number[]
}

/**
 * A fact has one owner: a list of people in "about" ("Ana, Bruno", "Ana e Bruno"), as a small model
 * sometimes writes, becomes its first participant, else its first name, so no "person" is a list.
 */
function onePerson(about: string, participants: Map<string, number>): string {
  const parts = about.split(/\s*(?:,|;|\/|&|\be\b)\s*/).filter(Boolean)
  if (parts.length < 2 || participants.has(about)) return about
  return parts.find((p) => matchParticipant(p, participants) !== undefined) ?? parts[0]
}

/** `span` is the first and last day ('YYYY-MM-DD') of the messages read. */
export function validateExtraction(out: unknown, allowed: Set<number>, participants: Map<string, number>, span: { from: string; to: string }) {
  if (!isObj(out)) throw new EngineError('Extração em formato inválido.', 'bad-output')
  const facts = (Array.isArray(out.facts) ? out.facts : []).filter(isObj).flatMap((f): FactDraft[] => {
    const text = str(f.text)
    const about = onePerson(str(f.about), participants)
    const messageIds = validIds(f.message_ids, allowed)
    if (!clean(text) || !about || !messageIds.length) return []
    const participantId = matchParticipant(about, participants) ?? null
    if (participantId === null && (about.length > 40 || NOT_A_PERSON.has(norm(about)))) return []
    const category = CATEGORIES.includes(f.category as Category) ? (f.category as Category) : 'outro'
    return [{ participantId, subject: participantId === null ? about : null, text, category, importance: level(f.importance), messageIds }]
  })
  // what was said can be about last year or planned for the next one, but not further than that
  const year = (d: string, by: number) => `${+d.slice(0, 4) + by}${d.slice(4)}`
  const events = (Array.isArray(out.events) ? out.events : []).filter(isObj).flatMap((e): EventDraft[] => {
    const date = str(e.date)
    const title = str(e.title)
    const messageIds = validIds(e.message_ids, allowed)
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && date >= year(span.from, -1) && date <= year(span.to, 1)
    if (!ok || !clean(title) || !messageIds.length) return []
    const summary = str(e.summary)
    const people = (Array.isArray(e.people) ? e.people : []).map(str).filter((p) => p && p.length <= 40)
    return [{ date, title, summary: clean(summary) ? summary : '', people: [...new Set(people)], importance: level(e.importance), messageIds }]
  })
  return { facts, events }
}

export interface StoredTwin {
  id: number
  date: string
  title: string
  importance: number
  messageIds: number[]
}

/**
 * The same happening noted twice (two pieces of the chat both mention the exam of that day):
 * same day, and either a message in common or mostly the same words in the title.
 * Returns, for each one to keep, the ones it absorbs and the messages of all of them.
 */
export function twins(events: StoredTwin[]): { keep: number; drop: number[]; messageIds: number[] }[] {
  const words = (e: StoredTwin) => new Set(terms(e.title))
  const alike = (a: StoredTwin, b: StoredTwin) => {
    if (a.messageIds.some((id) => b.messageIds.includes(id))) return true
    const [wa, wb] = [words(a), words(b)]
    const shared = [...wa].filter((w) => wb.has(w)).length
    return shared >= 2 && shared / (wa.size + wb.size - shared) >= 0.5
  }
  const out: { keep: number; drop: number[]; messageIds: number[] }[] = []
  for (const sameDay of Map.groupBy(events, (e) => e.date).values()) {
    // the one that weighs most, then the best supported, stays
    const left = [...sameDay].sort((a, b) => b.importance - a.importance || b.messageIds.length - a.messageIds.length || a.id - b.id)
    while (left.length) {
      const head = left.shift()!
      const same = left.filter((e) => alike(head, e))
      if (!same.length) continue
      for (const e of same) left.splice(left.indexOf(e), 1)
      out.push({ keep: head.id, drop: same.map((e) => e.id), messageIds: [...new Set([head, ...same].flatMap((e) => e.messageIds))].sort((a, b) => a - b) })
    }
  }
  return out
}
