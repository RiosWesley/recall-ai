// Ranking metrics for the eval. A rank is 1-based; null means the target is not in the list.

export type Rank = number | null

export interface Metrics {
  n: number
  r1: number
  r5: number
  r10: number
  mrr: number
}

/** Position of the first item that holds a target. */
export function firstRank<T>(list: T[], isTarget: (item: T) => boolean): Rank {
  const i = list.findIndex(isTarget)
  return i < 0 ? null : i + 1
}

export function metrics(ranks: Rank[]): Metrics {
  const n = ranks.length
  const at = (k: number) => (n ? ranks.filter((r) => r !== null && r <= k).length / n : 0)
  return { n, r1: at(1), r5: at(5), r10: at(10), mrr: n ? ranks.reduce<number>((s, r) => s + (r ? 1 / r : 0), 0) / n : 0 }
}

export interface Change {
  id: number
  from: Rank
  to: Rank
}

/** Per-case rank changes between two runs of one mode, keyed by case id. */
export function compareRanks(before: Record<string, Rank>, after: Record<string, Rank>) {
  const better: Change[] = []
  const worse: Change[] = []
  const worth = (r: Rank) => (r === null ? Infinity : r)
  for (const [id, to] of Object.entries(after)) {
    if (!(id in before)) continue
    const from = before[id]
    if (worth(to) < worth(from)) better.push({ id: +id, from, to })
    else if (worth(to) > worth(from)) worse.push({ id: +id, from, to })
  }
  return {
    better,
    worse,
    added: Object.keys(after).filter((id) => !(id in before)).map(Number),
    removed: Object.keys(before).filter((id) => !(id in after)).map(Number),
  }
}
