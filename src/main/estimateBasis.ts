// What this computer's records say about the engines, for the estimates (src/shared/estimate.ts):
// how many messages each family of models has read, what that cost and how long it was busy; and
// how many media files each chat still has to read.
import type { Db } from '../core/db/open.ts'
import { pendingIn } from '../core/media/understand.ts'
import { activeMinutes, type Observation } from '../shared/estimate.ts'

const READING = "('extracao', 'resumo', 'perfil')"

function familyOf(model: string): Observation['family'] | null {
  if (model.startsWith('openrouter/')) return 'openrouter'
  if (model.startsWith('local/')) return 'local'
  if (model.startsWith('gemini')) return 'gemini'
  return null
}

export function observations(db: Db): Observation[] {
  const sizes = new Map((db.prepare('SELECT chat_id, count(*) AS n FROM messages GROUP BY chat_id').all() as { chat_id: number; n: number }[]).map((r) => [r.chat_id, r.n]))
  const out = new Map<Observation['family'], Observation & { chats: Set<number>; times: number[] }>()
  const of = (f: Observation['family']) => out.get(f) ?? out.set(f, { family: f, messages: 0, readUsd: 0, minutes: 0, chats: new Set(), times: [] }).get(f)!

  // a chat counts for a family once it has a summary by it: it was read through
  for (const r of db.prepare('SELECT DISTINCT chat_id, model FROM summaries').all() as { chat_id: number; model: string }[]) {
    const f = familyOf(r.model)
    if (f) of(f).chats.add(r.chat_id)
  }
  for (const r of db.prepare(`SELECT model, coalesce(sum(cost_usd), 0) AS usd FROM engine_usage WHERE purpose IN ${READING} GROUP BY model`).all() as { model: string; usd: number }[]) {
    const f = familyOf(r.model)
    if (f) of(f).readUsd += r.usd
  }
  for (const r of db.prepare(`SELECT model, at FROM engine_usage WHERE purpose IN ${READING}`).all() as { model: string; at: string }[]) {
    const f = familyOf(r.model)
    if (f) of(f).times.push(Date.parse(r.at))
  }
  return [...out.values()].map(({ chats, times, ...o }) => ({ ...o, messages: [...chats].reduce((n, c) => n + (sizes.get(c) ?? 0), 0), minutes: activeMinutes(times) }))
}

/** Media files still to read, by chat id (as the renderer spells ids). */
export function mediaLeftByChat(db: Db): Record<string, number> {
  const out: Record<string, number> = {}
  for (const id of db.prepare('SELECT DISTINCT m.chat_id FROM media_files f JOIN messages m ON m.id = f.message_id').pluck().all() as number[]) {
    const n = pendingIn(db, id).length
    if (n) out[String(id)] = n
  }
  return out
}
