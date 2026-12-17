// A structured reply whose message ids are not the prompt's own is worth asking again: measured on
// DeepSeek V4.1 Flash through OpenRouter, about one reply in five came back with every message_ids
// list empty or holding small made-up numbers, on several providers. The indexing drops such items
// as ungrounded, so without a retry a whole piece of the chat would be lost without an error.

/** The [m123] ids a prompt shows; empty when it shows none (then nothing can be checked). */
export const promptIds = (prompt: string) => new Set([...prompt.matchAll(/\[m(\d+)\]/g)].map((m) => Number(m[1])))

/** Every `message_ids` list anywhere in the reply. */
function idLists(v: unknown, out: unknown[][] = []): unknown[][] {
  if (Array.isArray(v)) v.forEach((x) => idLists(x, out))
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      if (k === 'message_ids' && Array.isArray(x)) out.push(x)
      else idLists(x, out)
    }
  return out
}

/** False when the reply cites messages, but fewer than half of its citing items cite one the prompt shows. */
export function grounded(reply: unknown, shown: Set<number>): boolean {
  if (!shown.size) return true
  const lists = idLists(reply)
  if (!lists.length) return true
  const good = lists.filter((l) => l.some((id) => typeof id === 'number' && shown.has(id))).length
  return good * 2 >= lists.length
}
