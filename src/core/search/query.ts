// Reads dates, "I said" and counting out of a typed query. Code, not a model.
import { norm, terms } from '../text.ts'

export interface Filters {
  /** participant ids; the user's own participants when the person is "you" */
  participantIds?: number[]
  chatId?: number
  /** YYYY-MM-DD, inclusive */
  from?: string
  to?: string
  sender?: 'self' | 'others'
}

export interface ParsedQuery {
  terms: string[]
  filters: Filters
  /** "quantas vezes falamos de X" -> X */
  count: string | null
}

const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const pad = (n: number) => String(n).padStart(2, '0')
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** `today` is 'YYYY-MM-DD'; relative dates ("ano passado") count from it. */
export function parseQuery(query: string, today: string): ParsedQuery {
  let q = ` ${norm(query)} `
  const filters: Filters = {}
  const year = +today.slice(0, 4)
  const month = +today.slice(5, 7)
  const take = (re: RegExp) => {
    const m = re.exec(q)
    if (m) q = q.replace(m[0], ' ')
    return m
  }

  let count: string | null = null
  const c = take(/^\s*quant[ao]s vezes\b.*?\b(?:de|do|da|dos|das|sobre|em|a palavra|o termo)\s+(.+?)\s*\??\s*$/)
  if (c) count = c[1].replace(/^["“']|["”']$/g, '').trim()

  const monthYear = take(new RegExp(`\\b(?:em |no mes de )?(${MONTHS.join('|')})(?: de)? (20\\d\\d)\\b`))
  const yearOnly = !monthYear && take(/\b(?:em |no ano de |de )?(20\d\d)\b/)
  if (monthYear) {
    const y = +monthYear[2]
    const m = MONTHS.indexOf(monthYear[1]) + 1
    Object.assign(filters, { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${lastDay(y, m)}` })
  } else if (yearOnly) {
    Object.assign(filters, { from: `${yearOnly[1]}-01-01`, to: `${yearOnly[1]}-12-31` })
  } else if (take(/\b(?:no |do )?ano passado\b/)) {
    Object.assign(filters, { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` })
  } else if (take(/\b(?:neste|nesse|este|esse) ano\b/)) {
    Object.assign(filters, { from: `${year}-01-01`, to: today })
  } else if (take(/\b(?:no |do )?mes passado\b/)) {
    const y = month === 1 ? year - 1 : year
    const m = month === 1 ? 12 : month - 1
    Object.assign(filters, { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${lastDay(y, m)}` })
  }

  if (take(/\beu (?:disse|falei|mandei|contei|escrevi|perguntei)\b/)) filters.sender = 'self'

  return { terms: count ? terms(count) : terms(q), filters, count }
}

/** Typed filters win over the ones read from the text. */
export const mergeFilters = (fromText: Filters, chosen: Filters): Filters => ({ ...fromText, ...Object.fromEntries(Object.entries(chosen).filter(([, v]) => v !== undefined)) })
