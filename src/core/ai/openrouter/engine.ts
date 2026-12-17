// An AiEngine over OpenRouter: summaries, extraction, profiles and answers go to a hosted model;
// embeddings (and media, when present) come from another engine, the local one by default.
import { EngineError, type AiEngine, type Purpose } from '../engine.ts'
import type { Recorder } from '../usage.ts'
import { chat, chatStream, type CallUsage, type ChatRequest, type Reasoning } from './client.ts'

export const OPENROUTER_MODEL = 'deepseek/deepseek-v4.1-flash-1214'

/** Model ids are stored with this prefix, so spend and derived data say where they came from. */
export const storedOpenRouterId = (model: string) => `openrouter/${model}`

export interface OpenRouterOptions {
  model?: string
  /** thinking for the background calls; answers have their own setting */
  reasoning?: Reasoning
  answerReasoning?: Reasoning
  /**
   * Provider routing. The default keeps prompts away from providers that retain or train on them
   * and from providers that would ignore the JSON schema.
   */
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
  /** 'schema' when the text was not JSON or was cut, 'error' when the call failed */
  failed?: 'schema' | 'error'
  error?: string
}

export const PRIVATE_ROUTING = { data_collection: 'deny', require_parameters: true } as const

/** Room for one structured output (an extraction of a busy window lists many facts) plus thinking. */
const MAX_TOKENS = 16_000
const WAITS = [2000, 8000, 20000]
/** a reply that is not JSON is asked again this many times */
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
  const provider = opts.provider ?? PRIVATE_ROUTING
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
  const request = (system: string, prompt: string, reasoning: Reasoning): ChatRequest => ({ model, system, prompt, reasoning, provider, maxTokens: MAX_TOKENS })

  return {
    models: { answer: stored, extract: stored, enrich: stored, embed: embedder.models.embed, embedDims: embedder.models.embedDims },
    parallel: () => opts.parallel ?? 8,
    embed: (texts, kind, purpose) => embedder.embed(texts, kind, purpose),
    ...(embedder.readMedia ? { readMedia: embedder.readMedia.bind(embedder) } : {}),

    async generateStructured({ system, prompt, schema, purpose }) {
      for (let attempt = 0; ; attempt++) {
        const t0 = Date.now()
        let r: Awaited<ReturnType<typeof chat>>
        try {
          r = await patiently(() => chat(apiKey, { ...request(system, prompt, opts.reasoning ?? 'off'), schema }))
        } catch (err) {
          observe({ purpose, usage: null, ms: Date.now() - t0, failed: 'error', error: err instanceof Error ? err.message.slice(0, 120) : String(err) })
          throw err
        }
        note(purpose, r.usage)
        try {
          if (r.finish === 'length') throw new SyntaxError('cut')
          const out = JSON.parse(r.text)
          observe({ purpose, usage: r.usage, ms: Date.now() - t0 })
          return out
        } catch {
          observe({ purpose, usage: r.usage, ms: Date.now() - t0, failed: 'schema' })
          if (attempt >= SCHEMA_RETRIES) throw new EngineError('O OpenRouter não devolveu um JSON válido.', 'bad-output')
        }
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
