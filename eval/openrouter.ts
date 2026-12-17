// The OpenRouter engine as eval/lab.ts runs it (--engine openrouter). Each call's provider, tokens,
// cost, time and failures go to <data>/openrouter-calls.jsonl (no text), read by eval/openrouter-report.ts.
//   --model <openrouter id>               default deepseek/deepseek-v4.1-flash-1214
//   --reasoning off|low|medium|high      background calls (default off); --answer-reasoning for answers (default off)
//   --small-prompts                       the prompts written for small local models instead of the cloud ones
//   --parallel <n>                        background calls in flight (default 8)
//   --provider '<json>'                   routing preferences merged over { data_collection: deny, require_parameters: true }
import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Db } from '../src/core/db/open.ts'
import type { AiEngine } from '../src/core/ai/engine.ts'
import type { Reasoning } from '../src/core/ai/openrouter/client.ts'
import { createOpenRouterEngine, OPENROUTER_MODEL, PRIVATE_ROUTING } from '../src/core/ai/openrouter/engine.ts'
import { usageRecorder } from '../src/core/ai/usage.ts'

const REASONING: Reasoning[] = ['off', 'low', 'medium', 'high']

export function openRouterBench(db: Db, dataDir: string, arg: (name: string) => string | undefined, local: () => AiEngine): AiEngine {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) throw new Error('OPENROUTER_API_KEY is not set')
  const reasoning = (name: string) => {
    const v = (arg(name) ?? 'off') as Reasoning
    if (!REASONING.includes(v)) throw new Error(`--${name}: ${REASONING.join(' | ')}`)
    return v
  }
  const log = join(dataDir, 'openrouter-calls.jsonl')
  const e = createOpenRouterEngine(key, local(), usageRecorder(db), {
    model: arg('model') ?? OPENROUTER_MODEL,
    reasoning: reasoning('reasoning'),
    answerReasoning: reasoning('answer-reasoning'),
    parallel: Number(arg('parallel') ?? 8),
    provider: { ...PRIVATE_ROUTING, ...JSON.parse(arg('provider') ?? '{}') },
    observe: (c) => appendFileSync(log, JSON.stringify({ at: new Date().toISOString(), ...c }) + '\n'),
  })
  console.log(`openrouter: ${arg('model') ?? OPENROUTER_MODEL} reasoning ${reasoning('reasoning')}/${reasoning('answer-reasoning')}${process.argv.includes('--small-prompts') ? ' small-prompts' : ''}`)
  if (!process.argv.includes('--small-prompts')) return e
  // the indexing picks the small-model prompts for model ids under local/ (src/core/ai/local/catalog.ts)
  const small = (id: string) => `local/${id}`
  return { ...e, models: { ...e.models, answer: small(e.models.answer), extract: small(e.models.extract), enrich: small(e.models.enrich) } }
}
