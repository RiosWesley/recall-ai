// The standardising pass: notes written by an older prompt are rewritten in the standard form by the
// model, from their text alone. A rewrite is only taken when it keeps every number and brings no
// name the old text did not have; otherwise the old text stays, tidied by code.
import type { JsonSchema } from '../../ai/engine.ts'
import { CATEGORIES, type Category } from '../enrichment.ts'
import { tidyFact, tidySummary, tidyTitle, planCategory, type Voice } from './facts.ts'
import { tidyDates, tidySpacing, words } from './text.ts'

export interface StoredFactNote {
  id: number
  /** how the text calls whom the fact is about */
  about: string
  category: string
  text: string
}

export interface StoredEventNote {
  id: number
  date: string
  title: string
  summary: string
}

export const standardizeSchema: JsonSchema = {
  type: 'object',
  properties: {
    facts: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, text: { type: 'string' }, category: { type: 'string', enum: [...CATEGORIES] } }, required: ['id', 'text', 'category'] } },
    events: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, title: { type: 'string' }, summary: { type: 'string' } }, required: ['id', 'title', 'summary'] } },
  },
  required: ['facts', 'events'],
}

const line = (s: string) => s.replace(/\s+/g, ' ').replace(/\|/g, '/')
export const standardizePrompt = (chat: string, facts: StoredFactNote[], events: StoredEventNote[]) =>
  [`Conversa "${chat}".`, ...facts.map((f) => `F${f.id} | sobre: ${f.about} | ${f.category} | ${line(f.text)}`), ...events.map((e) => `E${e.id} | ${e.date} | ${line(e.title)} | ${line(e.summary)}`)].join('\n')

const numbers = (text: string) => new Set((tidyDates(text).match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, '')))
const capitalised = (text: string) => (text.match(/\p{Lu}[\p{L}'-]*/gu) ?? []).flatMap(words)

/** A rewrite says the same as the old text: same numbers, no new names, about the same length. */
export function keepsMeaning(old: string, rewrite: string, names: string[]): boolean {
  const [a, b] = [numbers(old), numbers(rewrite)]
  if (a.size !== b.size || [...a].some((n) => !b.has(n))) return false
  const known = new Set([...words(old), ...names.flatMap(words)])
  if (capitalised(rewrite).some((w) => !known.has(w))) return false
  const [la, lb] = [tidySpacing(old).length, tidySpacing(rewrite).length]
  return lb <= la * 1.6 + 30 && lb >= la * 0.5
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const rows = (x: unknown) => (Array.isArray(x) ? x.filter(isObj) : [])
const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '')

export interface Standardized {
  facts: Map<number, { text: string; category: Category }>
  events: Map<number, { title: string; summary: string }>
  /** rewrites refused because they changed a number or brought a name */
  refused: number
}

/**
 * Every stored note comes back in the standard form: rewritten by the model when the rewrite keeps
 * the meaning, else tidied by code. `voiceOf` says how a fact's texts call its subject and the exporter.
 */
export function applyStandardized(out: unknown, facts: StoredFactNote[], events: StoredEventNote[], voiceOf: (f: StoredFactNote) => Voice, self: string | null, names: string[]): Standardized {
  const o = isObj(out) ? out : {}
  const factOut = new Map(rows(o.facts).map((r) => [r.id as number, r]))
  const eventOut = new Map(rows(o.events).map((r) => [r.id as number, r]))
  let refused = 0
  const take = (old: string, rewrite: string, extra: string[]) => {
    if (!rewrite) return old
    if (keepsMeaning(old, rewrite, [...names, ...extra])) return rewrite
    refused++
    return old
  }
  const result: Standardized = { facts: new Map(), events: new Map(), refused: 0 }
  for (const f of facts) {
    const r = factOut.get(f.id)
    const voice = voiceOf(f)
    const text = tidyFact(take(f.text, str(r?.text), [voice.subject ?? '', voice.self ?? '']), voice)
    const given = str(r?.category) as Category
    const category = CATEGORIES.includes(given) ? given : CATEGORIES.includes(f.category as Category) ? (f.category as Category) : 'outro'
    result.facts.set(f.id, { text, category: planCategory(text, category, voice.subject) })
  }
  for (const e of events) {
    const r = eventOut.get(e.id)
    const title = tidyTitle(take(e.title, str(r?.title), [self ?? '']), self)
    const summary = tidySummary(e.summary ? take(e.summary, str(r?.summary), [self ?? '']) : '', self)
    result.events.set(e.id, { title, summary })
  }
  result.refused = refused
  return result
}
