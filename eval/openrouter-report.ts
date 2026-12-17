// Aggregates of an OpenRouter bench run, and the key's spend. Prints numbers only, never text or the key.
//   node eval/openrouter-report.ts calls --data <dir> [--since <ISO>]   providers, cost, speed and failures per kind of work
//   node eval/openrouter-report.ts key                                   the key's total usage in dollars (OPENROUTER_API_KEY)
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CallInfo } from '../src/core/ai/openrouter/engine.ts'
import { OPENROUTER_BASE } from '../src/core/ai/openrouter/client.ts'

const [command, ...rest] = process.argv.slice(2)
const arg = (name: string) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : undefined)

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : null
}

function calls(dir: string) {
  const file = join(dir, 'openrouter-calls.jsonl')
  if (!existsSync(file)) return console.log('no calls logged')
  const since = arg('since') ?? ''
  const rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as CallInfo & { at: string }).filter((r) => r.at >= since)
  for (const [purpose, list] of Map.groupBy(rows, (r) => r.purpose)) {
    const ok = list.filter((r) => r.usage)
    const sum = (f: (r: (typeof ok)[number]) => number) => ok.reduce((a, r) => a + f(r), 0)
    const providers = Object.fromEntries(
      [...Map.groupBy(ok, (r) => r.usage!.provider ?? '?')].map(([p, l]) => [p, { calls: l.length, input: l.reduce((a, r) => a + r.usage!.input, 0), output: l.reduce((a, r) => a + r.usage!.output, 0), usd: +l.reduce((a, r) => a + (r.usage!.costUsd ?? 0), 0).toFixed(4), medianMs: median(l.map((r) => r.ms)) }]),
    )
    console.log(
      JSON.stringify({
        purpose,
        calls: list.length,
        schemaFailures: list.filter((r) => r.failed === 'schema').length,
        ungrounded: list.filter((r) => r.failed === 'ungrounded').length,
        errors: list.filter((r) => r.failed === 'error').length,
        input: sum((r) => r.usage!.input),
        output: sum((r) => r.usage!.output),
        reasoning: sum((r) => r.usage!.reasoning),
        cachedInput: sum((r) => r.usage!.cached ?? 0),
        usd: +sum((r) => r.usage!.costUsd ?? 0).toFixed(4),
        unpriced: ok.filter((r) => r.usage!.costUsd === null).length,
        medianMs: median(list.map((r) => r.ms)),
        medianFirstTokenMs: median(list.flatMap((r) => (r.firstTokenMs === undefined ? [] : [r.firstTokenMs]))),
        providers,
        errorSamples: [...new Set(list.filter((r) => r.error).map((r) => r.error!.slice(0, 80)))].slice(0, 3),
      }),
    )
  }
}

async function key() {
  const res = await fetch(`${OPENROUTER_BASE}/key`, { headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY ?? ''}` } })
  const j = (await res.json()) as { data?: { usage?: number; limit?: number | null } }
  console.log(JSON.stringify({ usage: j.data?.usage, limit: j.data?.limit ?? null }))
}

if (command === 'calls') calls(arg('data') ?? (console.error('missing --data'), process.exit(1)))
else if (command === 'key') await key()
else console.error('use: calls | key')
