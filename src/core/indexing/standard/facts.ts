// A fact, event or bio brought to the standard form by code alone (docs/fatos-e-bios.md).
import { norm } from '../../text.ts'
import { capitalise, replaceSecondPerson, splitSentences, tidyDates, tidySentence, tidySpacing } from './text.ts'

export interface Voice {
  /** how the text calls the person the fact is about ('Ana'), when known */
  subject: string | null
  /** how the text calls the person who exported the chats, when known */
  self: string | null
}

/** A sentence that opens with a pronoun instead of the name of whom it is about. */
const PRONOUN_START = /^(?:ele|ela)(?=\s)/i

export function tidyFact(text: string, voice: Voice): string {
  let t = tidySpacing(text)
  if (voice.subject && PRONOUN_START.test(t)) t = t.replace(PRONOUN_START, voice.subject)
  return tidySentence(t, voice.self)
}

/** The plan verbs that, right after the name, make a fact a plan. */
const PLAN_OPENER = /^(?:planeja|planejam|pensa em|pensam em|pretende|pretendem|quer|querem)\b/

/** A fact worded as a plan ("Ana planeja...") is filed as a plan, whatever category the model gave it. */
export function planCategory<C extends string>(text: string, category: C, subject: string | null): C | 'plano' {
  if (category === 'plano') return category
  let rest = norm(text)
  const name = subject ? norm(subject) : ''
  if (name && rest.startsWith(`${name} `)) rest = rest.slice(name.length + 1)
  return PLAN_OPENER.test(rest) ? 'plano' : category
}

/** An event title: no closing period, capital letter, 'Seu/Sua X' becomes 'X de <self>'. */
export function tidyTitle(title: string, self: string | null): string {
  let t = tidyDates(tidySpacing(title)).replace(/[.\s]+$/, '')
  const own = /^(?:seu|sua|seus|suas)\s+(.+)$/i.exec(t)
  if (own && self) t = `${own[1]} de ${self}`
  return capitalise(replaceSecondPerson(t, self))
}

/** A bio: each sentence tidied, at most `maxSentences` of them. Fact ids a model cites inline ("(189)") go. */
export function tidyBio(text: string, self: string | null, maxSentences = 4): string {
  const sentences = splitSentences(tidySpacing(text.replace(/\s*\((?:\d+(?:\s*[,;e]\s*\d+)*)\)/g, ''))).map((s) => tidySentence(s, self))
  return sentences.slice(0, maxSentences).join(' ')
}

/** An event summary, or '' when there was none. */
export const tidySummary = (summary: string, self: string | null) => (summary.trim() ? tidySentence(summary, self) : '')
