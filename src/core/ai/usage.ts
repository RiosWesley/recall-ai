// Spend per engine call: written where every Gemini call passes (gemini.ts), read by Ajustes › Motor de IA.
import type { Db } from '../db/open.ts'
import type { Purpose } from './engine.ts'
import { costUsd } from './prices.ts'

export interface UsageEntry {
  purpose: Purpose
  model: string
  /** from the response's usage metadata; null when the response had none */
  tokens: { input: number; output: number } | null
  /** 'flex': billed at the Flex tier's price (half the standard one) */
  tier?: 'flex'
  /** dollars the provider reported for this call (OpenRouter); wins over the list price */
  costUsd?: number
}

export type Recorder = (entry: UsageEntry) => void

export function usageRecorder(db: Db, now = () => new Date().toISOString()): Recorder {
  const insert = db.prepare('INSERT INTO engine_usage (at, purpose, model, input_tokens, output_tokens, cost_usd) VALUES (?, ?, ?, ?, ?, ?)')
  return ({ purpose, model, tokens, tier, costUsd: reported }) => {
    const at = now()
    insert.run(at, purpose, model, tokens?.input ?? null, tokens?.output ?? null, reported ?? costUsd(model, at, tokens?.input ?? null, tokens?.output ?? null, tier))
  }
}

export interface UsageLine {
  calls: number
  input: number
  output: number
  costUsd: number
  /** calls whose tokens are unknown: input/output above leave them out */
  unmeasured: number
  /** calls whose cost is unknown: costUsd above leaves them out */
  unpriced: number
}

export interface UsageDay {
  /** local calendar day, 'YYYY-MM-DD' */
  day: string
  purpose: Purpose
  calls: number
  costUsd: number
  unpriced: number
}

export interface UsageSummary {
  byPurpose: (UsageLine & { purpose: Purpose })[]
  total: UsageLine
  /** cost per local day and kind of work, oldest first; days without calls are absent */
  byDay: UsageDay[]
  /** of the calls above, the ones run on this computer (models 'local/...'): they cost nothing */
  local: { calls: number; tokens: number }
  /** cost by who was paid: OpenRouter reports what it billed, Gemini's is tokens at list price */
  byProvider: { provider: 'openrouter' | 'gemini'; calls: number; costUsd: number }[]
}

/** Spend grouped by kind of work, for calls at or after `since` (ISO UTC), or all of them. */
export function usageSummary(db: Db, since: string | null): UsageSummary {
  const byPurpose = db
    .prepare(
      `SELECT purpose, count(*) AS calls, coalesce(sum(input_tokens), 0) AS input, coalesce(sum(output_tokens), 0) AS output,
         coalesce(sum(cost_usd), 0) AS costUsd, sum(input_tokens IS NULL) AS unmeasured, sum(cost_usd IS NULL) AS unpriced
       FROM engine_usage WHERE at >= ? GROUP BY purpose ORDER BY costUsd DESC, calls DESC`,
    )
    .all(since ?? '') as UsageSummary['byPurpose']
  const total: UsageLine = { calls: 0, input: 0, output: 0, costUsd: 0, unmeasured: 0, unpriced: 0 }
  for (const r of byPurpose) for (const k of Object.keys(total) as (keyof UsageLine)[]) total[k] += r[k]
  const local = db
    .prepare("SELECT count(*) AS calls, coalesce(sum(input_tokens), 0) + coalesce(sum(output_tokens), 0) AS tokens FROM engine_usage WHERE at >= ? AND model LIKE 'local/%'")
    .get(since ?? '') as UsageSummary['local']
  const byProvider = db
    .prepare(
      `SELECT CASE WHEN model LIKE 'openrouter/%' THEN 'openrouter' ELSE 'gemini' END AS provider, count(*) AS calls, coalesce(sum(cost_usd), 0) AS costUsd
       FROM engine_usage WHERE at >= ? AND model NOT LIKE 'local/%' GROUP BY provider ORDER BY costUsd DESC`,
    )
    .all(since ?? '') as UsageSummary['byProvider']
  return { byPurpose, total, byDay: usageByDay(db, since), local, byProvider }
}

/** Cost per local calendar day (this machine's time zone) and kind of work. */
export function usageByDay(db: Db, since: string | null): UsageDay[] {
  return db
    .prepare(
      `SELECT date(at, 'localtime') AS day, purpose, count(*) AS calls, coalesce(sum(cost_usd), 0) AS costUsd, sum(cost_usd IS NULL) AS unpriced
       FROM engine_usage WHERE at >= ? GROUP BY day, purpose ORDER BY day`,
    )
    .all(since ?? '') as UsageDay[]
}
