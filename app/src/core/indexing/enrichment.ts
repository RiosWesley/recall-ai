// Schemas for the enrichment calls and the code that checks what comes back.
// Anything citing a message outside its input, or naming an unknown person, is dropped.
import { EngineError, type JsonSchema } from '../ai/engine.ts'

const ids: JsonSchema = { type: 'array', items: { type: 'integer' } }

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
        properties: { about: { type: 'string', description: 'nome do participante, exatamente como na lista' }, text: { type: 'string' }, message_ids: ids },
        required: ['about', 'text', 'message_ids'],
      },
    },
    events: {
      type: 'array',
      items: {
        type: 'object',
        properties: { date: { type: 'string', description: 'AAAA-MM-DD' }, title: { type: 'string' }, summary: { type: 'string' }, message_ids: ids },
        required: ['date', 'title', 'summary', 'message_ids'],
      },
    },
  },
  required: ['facts', 'events'],
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
const validIds = (x: unknown, allowed: Set<number>) => (Array.isArray(x) ? [...new Set(x.filter((n): n is number => Number.isInteger(n) && allowed.has(n)))] : [])

export function validateSummary(out: unknown, allowed: Set<number>) {
  const summary = isObj(out) ? str(out.summary) : ''
  const messageIds = isObj(out) ? validIds(out.message_ids, allowed) : []
  // no grounded summary is better than an ungrounded one
  if (!summary || !messageIds.length) throw new EngineError('Resumo sem mensagens de origem válidas.', 'bad-output')
  return { summary, messageIds }
}

export function validateExtraction(out: unknown, allowed: Set<number>, participants: Map<string, number>, period: string) {
  if (!isObj(out)) throw new EngineError('Extração em formato inválido.', 'bad-output')
  const facts = (Array.isArray(out.facts) ? out.facts : []).filter(isObj).flatMap((f) => {
    const text = str(f.text)
    const messageIds = validIds(f.message_ids, allowed)
    const participantId = participants.get(str(f.about))
    return text && messageIds.length && participantId !== undefined ? [{ participantId, text, messageIds }] : []
  })
  const events = (Array.isArray(out.events) ? out.events : []).filter(isObj).flatMap((e) => {
    const date = str(e.date)
    const title = str(e.title)
    const messageIds = validIds(e.message_ids, allowed)
    // an event dated outside its period is a misread; keep only the same year
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && date.slice(0, 4) === period.slice(0, 4)
    return ok && title && messageIds.length ? [{ date, title, summary: str(e.summary), messageIds }] : []
  })
  return { facts, events }
}
