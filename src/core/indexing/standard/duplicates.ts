// The same fact about the same person noted more than once (two pieces of a chat both say where
// she works). Decided by words alone: only near-identical wording merges, and the model-driven
// 'repeats' links of the profile pass catch the rest.
import { terms } from '../../text.ts'
import { words } from './text.ts'

export interface FactCopy {
  id: number
  /** whom the fact is about: facts of different people never merge */
  owner: string
  /** the piece of the chat it came from ('2026-05', '2026-05-12'); the earliest keeps the merged row */
  period: string
  text: string
  category: string
  importance: number
  /** 'YYYY-MM-DD' it was said */
  at: string
  messageIds: number[]
}

export interface Merge {
  /** the row that stays, holding the merged values below */
  keep: number
  drop: number[]
  text: string
  category: string
  importance: number
  at: string
  messageIds: number[]
}

/** Words that turn a statement around: two texts that differ by one of them say different things. */
const TURNS = new Set(['nao', 'nunca', 'deixou', 'parou', 'saiu', 'terminou', 'desistiu', 'ex', 'antes', 'agora', 'mais', 'voltou', 'largou'])

const numbers = (text: string) => new Set((text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, '')))
const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x))

interface Shape {
  fact: FactCopy
  flat: string
  terms: Set<string>
  numbers: Set<string>
  words: Set<string>
}

const shape = (fact: FactCopy): Shape => ({ fact, flat: words(fact.text).join(' '), terms: new Set(terms(fact.text)), numbers: numbers(fact.text), words: new Set(words(fact.text)) })

function alike(a: Shape, b: Shape): boolean {
  if (a.flat === b.flat) return true
  const cats = new Set([a.fact.category, b.fact.category])
  if (cats.size > 1 && !cats.has('outro')) return false
  if (!sameSet(a.numbers, b.numbers)) return false
  const differ = [...a.words].filter((w) => !b.words.has(w)).concat([...b.words].filter((w) => !a.words.has(w)))
  if (differ.some((w) => TURNS.has(w))) return false
  const shared = [...a.terms].filter((t) => b.terms.has(t)).length
  const small = Math.min(a.terms.size, b.terms.size)
  if (small < 3) return false
  // mostly the same words, or the shorter one said entirely by the longer one
  return shared / (a.terms.size + b.terms.size - shared) >= 0.7 || (small >= 4 && shared / small >= 0.9)
}

/** The copy whose wording stays: weightiest, then the one that says most, then the first noted. */
const better = (a: Shape, b: Shape) => b.fact.importance - a.fact.importance || b.terms.size - a.terms.size || b.fact.text.length - a.fact.text.length || a.fact.id - b.fact.id

/** Groups of copies of one fact; each comes back as one row with the evidence of all of them. */
export function factTwins(facts: FactCopy[]): Merge[] {
  const out: Merge[] = []
  for (const list of Map.groupBy(facts.map(shape), (s) => s.fact.owner).values()) {
    const groupOf = new Map<number, Shape[]>()
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (!alike(list[i], list[j])) continue
        const a = groupOf.get(list[i].fact.id)
        const b = groupOf.get(list[j].fact.id)
        if (a && b && a !== b) {
          a.push(...b)
          for (const s of b) groupOf.set(s.fact.id, a)
        } else if (!a && !b) {
          const g = [list[i], list[j]]
          for (const s of g) groupOf.set(s.fact.id, g)
        } else if (a && !b) (a.push(list[j]), groupOf.set(list[j].fact.id, a))
        else if (b && !a) (b.push(list[i]), groupOf.set(list[i].fact.id, b))
      }
    }
    for (const group of new Set(groupOf.values())) {
      const best = [...group].sort(better)[0].fact
      const home = [...group].sort((a, b) => a.fact.period.localeCompare(b.fact.period) || a.fact.id - b.fact.id)[0].fact
      out.push({
        keep: home.id,
        drop: group.map((s) => s.fact.id).filter((id) => id !== home.id),
        text: best.text,
        category: best.category,
        importance: Math.max(...group.map((s) => s.fact.importance)),
        at: group.map((s) => s.fact.at).filter(Boolean).sort()[0] ?? home.at,
        messageIds: [...new Set(group.flatMap((s) => s.fact.messageIds))].sort((a, b) => a - b),
      })
    }
  }
  return out
}
