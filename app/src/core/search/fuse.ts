/** Reciprocal rank fusion: items high in any list rise; k damps the head of each list. */
export function rrf<T>(lists: T[][], k = 60): { item: T; score: number }[] {
  const score = new Map<T, number>()
  for (const list of lists) list.forEach((item, rank) => score.set(item, (score.get(item) ?? 0) + 1 / (k + rank + 1)))
  return [...score].map(([item, s]) => ({ item, score: s })).sort((a, b) => b.score - a.score)
}

/** FTS ranks messages; lift that to a chunk ranking by each chunk's best message. */
export function chunksOfMessages(messageIds: number[], chunkOf: Map<number, number>): number[] {
  const seen = new Set<number>()
  for (const id of messageIds) {
    const c = chunkOf.get(id)
    if (c !== undefined) seen.add(c)
  }
  return [...seen]
}
