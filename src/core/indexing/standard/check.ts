// What of the standard (docs/fatos-e-bios.md) code can check: used by eval/uniformity.ts to measure
// how uniform stored facts and bios are. A text passes when it breaks none of the rules.
import { CATEGORIES } from '../enrichment.ts'
import { planCategory } from './facts.ts'
import { splitSentences, words } from './text.ts'

export type FactRule = 'forma' | 'pessoa' | 'nome' | 'tamanho' | 'frase' | 'data' | 'categoria' | 'sobra'
export type BioRule = 'forma' | 'pessoa' | 'nome' | 'tamanho' | 'sobra'

/** First and second person: the standard writes everyone in the third. */
const PERSONAL = new Set(['voce', 'voces', 'vc', 'eu', 'meu', 'minha', 'meus', 'minhas', 'comigo', 'contigo', 'teu', 'tua'])
/** Days told relative to when the message was sent, meaningless months later. */
const RELATIVE = /\b(?:ontem|anteontem|amanha|hoje|semana que vem|mes que vem|ano que vem|proxim[ao] (?:semana|mes|ano)|semana passada|mes passado)\b/
/** Leftovers of the model's answer in the text: cited ids ("(189)") or a copied field ("(importância 1)"). */
const LEFTOVER = /\(\d+(?:\s*[,;]\s*\d+)*\)|\(\s*import[aâ]ncia/i
const RAW_DATE = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2}\b(?!\d)/

const formOk = (text: string) => /^["“(]?[\p{Lu}\p{N}]/u.test(text) && /[.?]["”)]?$/.test(text) && text === text.trim()
const personal = (text: string) => words(text).some((w) => PERSONAL.has(w))
/** One spelling of a name word in another: equal, or one starts the other (a contact saved as "Anaa" is called "Ana"). */
const sameName = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)))
/** The text names the person: some word of the name (3+ letters) appears in it. A number-only contact is not checked. */
const named = (text: string, name: string | null) => {
  if (!name || /^[+\d\s().-]{8,}$/.test(name)) return true
  const own = words(text)
  return words(name).some((w) => w.length >= 3 && own.some((t) => sameName(t, w)))
}

export function factBreaks(fact: { text: string; category: string }, subject: string | null): FactRule[] {
  const { text, category } = fact
  const n = words(text).length
  const flat = words(text).join(' ')
  const out: FactRule[] = []
  if (!formOk(text)) out.push('forma')
  if (personal(text)) out.push('pessoa')
  if (!named(text, subject)) out.push('nome')
  if (n < 4 || n > 30 || text.length > 200) out.push('tamanho')
  if (splitSentences(text).length > 1) out.push('frase')
  if (RELATIVE.test(flat) || RAW_DATE.test(text)) out.push('data')
  if (LEFTOVER.test(text)) out.push('sobra')
  if (!(CATEGORIES as readonly string[]).includes(category) || planCategory(text, category, subject) !== category) out.push('categoria')
  return out
}

export function bioBreaks(text: string, name: string | null): BioRule[] {
  const out: BioRule[] = []
  const sentences = splitSentences(text)
  if (!sentences.every(formOk)) out.push('forma')
  if (personal(text)) out.push('pessoa')
  if (!named(sentences[0] ?? '', name)) out.push('nome')
  if (sentences.length < 1 || sentences.length > 4 || words(text).length > 70) out.push('tamanho')
  if (LEFTOVER.test(text)) out.push('sobra')
  return out
}

export interface Tally<R extends string> {
  total: number
  /** texts that break no rule */
  passing: number
  /** texts breaking each rule */
  breaks: Partial<Record<R, number>>
}

export function tally<R extends string>(results: R[][]): Tally<R> {
  const breaks: Partial<Record<R, number>> = {}
  for (const r of results) for (const rule of r) breaks[rule] = (breaks[rule] ?? 0) + 1
  return { total: results.length, passing: results.filter((r) => !r.length).length, breaks }
}
