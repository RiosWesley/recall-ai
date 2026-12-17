// What Início reads beyond people and the timeline. Stored data only: no engine calls.
import type { Db } from '../core/db/open.ts'
import type { UiChange, UiFact, UiMessage } from '../shared/api.ts'
import { MESSAGE_COLUMNS, toUiMessage, type MessageRow } from './convert.ts'

/** Days either side of today that count as "this week" in earlier years. */
const THIS_WEEK = 3
const PER_YEAR = 2
const YEARS = 3
const CHANGES = 6

/** 'MM-DD' for today and the days around it. */
export function daysAround(today: string, span = THIS_WEEK): string[] {
  const out: string[] = []
  for (let i = -span; i <= span; i++) {
    const d = new Date(`${today}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + i)
    out.push(d.toISOString().slice(5, 10))
  }
  return out
}

/** A sentence somebody wrote, not a link, a pasted list or a row of numbers. */
export function readable(text: string): boolean {
  const solid = text.replace(/\s/g, '')
  const letters = solid.replace(/[^\p{L}]/gu, '').length
  const words = text.trim().split(/\s+/)
  // answer keys and codes are mostly one-letter "words"
  const short = words.filter((w) => w.length <= 2).length
  return !/https?:\/\/|www\./i.test(text) && words.length >= 6 && letters / solid.length >= 0.8 && short / words.length < 0.5
}

/**
 * Up to two messages a year from this week in earlier years, newest year first:
 * the day itself before its neighbours, then the ones with more to read.
 */
export function messagesThisWeek(db: Db, today: string): UiMessage[] {
  const day = today.slice(5, 10)
  const rows = db
    .prepare(
      `SELECT ${MESSAGE_COLUMNS} FROM messages
       WHERE kind = 'text' AND participant_id IS NOT NULL AND substr(at, 1, 4) < ?
         AND substr(at, 6, 5) IN (SELECT value FROM json_each(?)) AND length(body) BETWEEN 40 AND 240
       ORDER BY substr(at, 6, 5) = ? DESC, length(body) DESC, id`,
    )
    .all(today.slice(0, 4), JSON.stringify(daysAround(today)), day) as MessageRow[]
  const byYear = Map.groupBy(rows.filter((r) => readable(r.body)), (r) => r.at.slice(0, 4))
  return [...byYear]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, YEARS)
    .flatMap(([, list]) => list.slice(0, PER_YEAR).sort((a, b) => a.at.localeCompare(b.at)))
    .map(toUiMessage)
}

/** Facts that a later fact replaced, each with its replacement, newest replacement first. */
export function recentChanges(people: { personId: string; facts: UiFact[] }[], limit = CHANGES): UiChange[] {
  const byId = new Map(people.flatMap((p) => p.facts.map((f) => [f.id, f] as const)))
  const seen = new Set<string>()
  const out: UiChange[] = []
  for (const { personId, facts } of people) {
    for (const before of facts) {
      const after = before.replacedBy ? byId.get(before.replacedBy) : undefined
      // a chain (a -> b -> c) shows only its last step, and one replacement shows once
      if (!after || after.replacedBy || seen.has(after.id)) continue
      seen.add(after.id)
      out.push({ personId, before, after })
    }
  }
  return out.sort((a, b) => b.after.at.localeCompare(a.after.at) || Number(b.after.id) - Number(a.after.id)).slice(0, limit)
}
