// An AiEngine over OpenRouter: summaries, extraction, profiles and answers go to a hosted model;
// embeddings (and media, when present) come from another engine, the local one by default.
import { EngineError, type AiEngine, type Purpose } from '../engine.ts'
import type { Recorder } from '../usage.ts'
import { chat, chatStream, type CallUsage, type ChatRequest, type Reasoning } from './client.ts'
import { grounded, promptIds } from './grounding.ts'

export const OPENROUTER_MODEL = 'deepseek/deepseek-v4.1-flash-1214'

/** Model ids are stored with this prefix, so spend and derived data say where they came from. */
export const storedOpenRouterId = (model: string) => `openrouter/${model}`

export interface OpenRouterOptions {
  model?: string
  /** thinking for the background calls; answers have their own setting */
  reasoning?: Reasoning
  answerReasoning?: Reasoning
  /**
   * Providers to try first, in order (OpenRouter slugs such as "modelrun/fp4"); any other provider
   * that meets the routing rules serves when these are down. Empty: OpenRouter picks by price.
   */
  order?: string[]
  /** routing preferences merged over the private defaults (a bench may pin one provider here) */
  provider?: Record<string, unknown>
  /** background calls in flight at once */
  parallel?: number
  /** each finished or failed call, for a bench to see providers, speed and retries */
  observe?: (call: CallInfo) => void
}

export interface CallInfo {
  purpose: Purpose
  usage: CallUsage | null
  ms: number
  /** milliseconds to the first answer token (answers only) */
  firstTokenMs?: number
  /** 'schema': not JSON or cut; 'ungrounded': cited messages the prompt does not show; 'error': the call failed */
  failed?: 'schema' | 'ungrounded' | 'error'
  error?: string
}

/** Only providers that neither retain nor train on prompts, and that honour the JSON schema. */
export const PRIVATE_ROUTING = { data_collection: 'deny', require_parameters: true } as const

/**
 * Cheapest first for our mix (output is most of the bill once the model thinks), measured on the
 * smallest benchmark chat with the same quality (docs/motor-openrouter.md). Prices per 1M in/out.
 */
export const DEFAULT_ORDER = [
  'modelrun/fp4', // 0.035 / 0.22
  'together/spot', // 0.06 / 0.24, spare capacity: may be preempted, then the next one serves
  'deepinfra/fp8', // 0.098 / 0.294
]

export const routing = (order: string[], extra: Record<string, unknown> = {}) => ({
  ...PRIVATE_ROUTING,
  ...(order.length ? { order, allow_fallbacks: true } : {}),
  ...extra,
})

/**
 * Appended to the system prompt of every call (structured output and answers). The owner saw a
 * benchmark elsewhere where this alone cut thinking tokens to about a third at near-equal accuracy;
 * it was not measured on this app's benchmark (docs/motor-openrouter.md). Gemini and local prompts
 * do not get it.
 */
export const DO_NOT_OVERTHINK = 'Do not overthink. Reason only as much as the task needs, then answer.'

export const withBrevity = (system: string) => (system ? `${system}\n\n${DO_NOT_OVERTHINK}` : DO_NOT_OVERTHINK)

/** Room for one structured output (an extraction of a busy window lists many facts) plus thinking. */
const MAX_TOKENS = 16_000
const WAITS = [2000, 8000, 20000]
/** a reply that is not JSON, or not grounded, is asked again this many times */
const SCHEMA_RETRIES = 2

async function patiently<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call()
    } catch (err) {
      if (!(err instanceof EngineError) || !(err.code === 'network' || err.code === 'quota') || attempt >= WAITS.length) throw err
      await new Promise((ok) => setTimeout(ok, WAITS[attempt]))
    }
  }
}

/** `embedder` supplies embed (and readMedia when it has it): its vectors are the ones stored. */
export function createOpenRouterEngine(apiKey: string, embedder: AiEngine, record?: Recorder, opts: OpenRouterOptions = {}): AiEngine {
  if (!apiKey) throw new EngineError('Configure a chave do OpenRouter.', 'auth')
  const model = opts.model ?? OPENROUTER_MODEL
  const stored = storedOpenRouterId(model)
  const provider = routing(opts.order ?? DEFAULT_ORDER, opts.provider)
  const note = (purpose: Purpose, u: CallUsage | null) => {
    try {
      record?.({ purpose, model: stored, tokens: u && { input: u.input, output: u.output }, ...(u?.costUsd != null ? { costUsd: u.costUsd } : {}) })
    } catch (err) {
      console.error('engine usage not recorded:', err instanceof Error ? err.message : err)
    }
  }
  const observe = (c: CallInfo) => {
    try {
      opts.observe?.(c)
    } catch {
      // a bench's bookkeeping never fails a call
    }
  }
  const request = (system: string, prompt: string, reasoning: Reasoning): ChatRequest => ({ model, system: withBrevity(system), prompt, reasoning, provider, maxTokens: MAX_TOKENS })

  return {
    models: { answer: stored, extract: stored, enrich: stored, embed: embedder.models.embed, embedDims: embedder.models.embedDims },
    parallel: () => opts.parallel ?? 8,
    embed: (texts, kind, purpose) => embedder.embed(texts, kind, purpose),
    ...(embedder.readMedia ? { readMedia: embedder.readMedia.bind(embedder) } : {}),

    async generateStructured({ system, prompt, schema, purpose }) {
      let reasoning = opts.reasoning ?? 'off'
      const shown = promptIds(prompt)
      for (let attempt = 0; ; attempt++) {
        const t0 = Date.now()
        let r: Awaited<ReturnType<typeof chat>>
        try {
          r = await patiently(() => chat(apiKey, { ...request(system, prompt, reasoning), schema }))
        } catch (err) {
          observe({ purpose, usage: null, ms: Date.now() - t0, failed: 'error', error: err instanceof Error ? err.message.slice(0, 120) : String(err) })
          throw err
        }
        note(purpose, r.usage)
        let out: unknown
        try {
          if (r.finish === 'length') throw new SyntaxError('cut')
          out = JSON.parse(r.text)
        } catch {
          observe({ purpose, usage: r.usage, ms: Date.now() - t0, failed: 'schema', error: r.finish === 'length' ? `cut (${reasoning})` : 'not json' })
          // measured: with thinking on, some calls think until the room runs out and never answer; asked again without it, they do
          if (r.finish === 'length') reasoning = 'off'
          if (attempt >= SCHEMA_RETRIES) throw new EngineError('O OpenRouter não devolveu um JSON válido.', 'bad-output')
          continue
        }
        // the last try is returned as it is: the indexing then drops what it cannot ground
        if (!grounded(out, shown) && attempt < SCHEMA_RETRIES) {
          observe({ purpose, usage: r.usage, ms: Date.now() - t0, failed: 'ungrounded' })
          continue
        }
        observe({ purpose, usage: r.usage, ms: Date.now() - t0 })
        return out
      }
    },

    async *answerStream({ system, prompt }) {
      const t0 = Date.now()
      let first: number | undefined
      let usage: CallUsage | null = null
      let failed: string | undefined
      try {
        const pieces = chatStream(apiKey, request(system, prompt, opts.answerReasoning ?? 'off'), (u) => (usage = u))
        for await (const piece of pieces) {
          first ??= Date.now() - t0
          yield piece
        }
      } catch (err) {
        failed = err instanceof Error ? err.message.slice(0, 120) : String(err)
        throw err
      } finally {
        note('resposta', usage)
        observe({ purpose: 'resposta', usage, ms: Date.now() - t0, firstTokenMs: first, ...(failed ? { failed: 'error' as const, error: failed } : {}) })
      }
    },
  }
}
