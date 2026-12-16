import { createHash } from 'node:crypto'
import type { ParsedMessage } from './parse.ts'

export const sha1 = (s: string | Buffer) => createHash('sha1').update(s).digest('hex')

/**
 * Stable identity for each parsed message, independent of the chat it lands in.
 * Two identical messages in the same minute differ by their occurrence number,
 * so both survive, and re-importing a longer export finds both again.
 */
export function identities(messages: ParsedMessage[]): string[] {
  const seen = new Map<string, number>()
  return messages.map((m) => {
    const base = `${m.at}\u0000${m.sender ?? ''}\u0000${m.kind}\u0000${m.body}`
    const occ = seen.get(base) ?? 0
    seen.set(base, occ + 1)
    return sha1(`${base}\u0000${occ}`)
  })
}

/**
 * Order inside each minute for the new messages, placed between the already stored
 * neighbours they sit between in this export. `known` holds stored orders by index.
 */
export function placeInMinute(atOf: (i: number) => string, count: number, known: Map<number, number>): number[] {
  const ord: number[] = new Array(count)
  let start = 0
  while (start < count) {
    let end = start
    while (end + 1 < count && atOf(end + 1) === atOf(start)) end++
    for (let i = start; i <= end; i++) {
      if (known.has(i)) {
        ord[i] = known.get(i)!
        continue
      }
      const prev = i > start ? ord[i - 1] : undefined
      let next: number | undefined
      for (let j = i + 1; j <= end; j++) if (known.has(j)) { next = known.get(j); break }
      ord[i] =
        prev === undefined && next === undefined ? i - start
        : prev === undefined ? next! - 1
        : next === undefined ? prev + 1
        : (prev + next) / 2
    }
    start = end + 1
  }
  return ord
}
