// Deterministic clean-up shared by facts, events and bios (docs/fatos-e-bios.md, "O que o código garante").
// Only what code can do safely: it never guesses meaning, so a doubtful case is left as it came.
import { norm } from '../../text.ts'

/** Words that join a full name and stay lowercase in it. */
const PARTICLES = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

const titleWord = (w: string, i: number) => (i > 0 && PARTICLES.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1))
/** 'wesley rios' -> 'Wesley Rios'; a word already written with capitals keeps them ('McDonald'). */
export const titleCase = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((w, i) => (w === w.toLowerCase() ? titleWord(w, i) : w))
    .join(' ')

/** A contact saved only as a number keeps the number. */
const isNumberName = (name: string) => /^[+\d\s().-]{8,}$/.test(name)

/**
 * How a text calls someone: the first name, capitalised; the full name when another person
 * in `others` has the same first name.
 */
export function callName(name: string, others: string[] = []): string {
  const clean = name.trim()
  if (!clean || isNumberName(clean)) return clean
  const first = norm(clean).split(/\s+/)[0]
  const clash = others.some((o) => norm(o.trim()) !== norm(clean) && norm(o.trim()).split(/\s+/)[0] === first)
  return titleCase(clash ? clean : clean.split(/\s+/)[0])
}

const MONTH_DAYS = (d: number, m: number) => d >= 1 && d <= 31 && m >= 1 && m <= 12
const pad = (n: string) => n.padStart(2, '0')

/** '2025-03-12', '12/3/2025' and '12/3/25' become '12/03/2025'. Anything that is not a valid day stays. */
export function tidyDates(text: string): string {
  return text
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (all, y: string, m: string, d: string) => (MONTH_DAYS(+d, +m) ? `${d}/${m}/${y}` : all))
    .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b(?!\/)/g, (all, d: string, m: string, y: string) => (MONTH_DAYS(+d, +m) ? `${pad(d)}/${pad(m)}/${y.length === 2 ? `20${y}` : y}` : all))
}

/** 'você' left over in a third-person text is the person who exported the chats. 'vocês' (plural) is left alone. */
export function replaceSecondPerson(text: string, self: string | null): string {
  if (!self) return text
  return text.replace(/(?<![\p{L}\p{N}])(você|voce|vc)(?![\p{L}\p{N}])/giu, self)
}

/** Capitalises the first letter of the text (after any opening quote or bracket). */
export const capitalise = (text: string) => text.replace(/^([^\p{L}\p{N}]*)(\p{Ll})/u, (_, lead: string, c: string) => lead + c.toUpperCase())

/** Whitespace, stray quotes and bullets, dashes, spacing around punctuation and money. */
export function tidySpacing(text: string): string {
  let t = text.replace(/\s+/g, ' ').trim()
  // a bullet or numbering the model put in front
  t = t.replace(/^(?:[-•*·]+|\d+[.)])\s+/, '')
  // the whole text wrapped in quotes
  if (/^["“'].*["”']$/.test(t) && !/["“”']/.test(t.slice(1, -1))) t = t.slice(1, -1).trim()
  // a field of the answer the model copied into the text ("(importância 1)", "[categoria: estudo]")
  t = t.replace(/\s*[([](?:import[aâ]ncia|categoria|category|importance)\s*:?\s*[\p{L}\d]*[)\]]/giu, '')
  // dashes used as punctuation read as commas
  t = t.replace(/\s+[—–]\s+/g, ', ').replace(/[—–]/g, '-')
  t = t.replace(/\s+([,.;:!?])/g, '$1').replace(/R\$\s*(?=\d)/g, 'R$ ').replace(/…/g, '...')
  return t
}

/** One closing period: no trailing comma or dash, '!' and '...' at the end read as '.'. A question keeps its mark. */
export function closeSentence(text: string): string {
  let t = text.replace(/[\s,;:\-]+$/, '')
  t = t.replace(/(?:\.\.\.|!+|\.{2,})$/, '.')
  if (!t) return t
  return /[.?]$/.test(t) || /[.?]["”')]$/.test(t) ? t : `${t}.`
}

/** The sentences of a text, split after '.', '!' or '?' followed by a capital letter (not inside 'R$ 1.500'). */
export const splitSentences = (text: string) =>
  text
    .split(/(?<=[.!?])\s+(?=["“(]?\p{Lu})/u)
    .map((s) => s.trim())
    .filter(Boolean)

/** One sentence brought to the standard form: spacing, dates, 'você', capital letter and period. */
export function tidySentence(text: string, self: string | null): string {
  return closeSentence(capitalise(tidyDates(replaceSecondPerson(tidySpacing(text), self))))
}

/** Meaningful words of a text, accents removed (for comparisons, never shown). */
export const words = (text: string) => norm(text).match(/[\p{L}\p{N}]+/gu) ?? []
