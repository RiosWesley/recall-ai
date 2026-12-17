// Gemini behind the AiEngine interface, using the Interactions API of @google/genai.
// Every Gemini call passes here, so this is where spend is recorded.
import { GoogleGenAI } from '@google/genai'
import { EngineError, type AiEngine, type JsonSchema, type Purpose } from './engine.ts'
import { ANSWER_THINKING, GEMINI as DEFAULTS, GEMINI_MEDIA } from './models.ts'
import type { Recorder, UsageEntry } from './usage.ts'
import { readMediaWithGemini } from './geminiMedia.ts'

// gemini-embedding-2 takes the task as a text prefix instead of task_type
const embedText = (text: string, kind: 'query' | 'document') =>
  kind === 'query' ? `task: search result | query: ${text}` : `title: none | text: ${text}`

export function classify(err: unknown): EngineError {
  if (err instanceof EngineError) return err
  const status = (err as { status?: number }).status
  const message = err instanceof Error ? err.message : String(err)
  if (status === 401 || status === 403 || /api key/i.test(message)) return new EngineError('Chave do Gemini recusada.', 'auth')
  if (status === 429) return new EngineError('Limite de uso do Gemini atingido. Tente mais tarde.', 'quota')
  if (status === undefined) return new EngineError(`Sem conexão com o Gemini: ${message}`, 'network')
  return new EngineError(`Gemini respondeu com erro ${status}: ${message}`, 'other')
}

/** Interactions API usage. No input count means no measurement; missing output or thought counts are 0. */
export type InteractionUsage = { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number; total_tokens?: number }
export function interactionTokens(u: InteractionUsage | undefined) {
  if (u?.total_input_tokens === undefined) return null
  const output = u.total_output_tokens ?? 0
  // thinking is billed as output: add it, unless total_tokens shows output already holds it
  const holdsThought = u.total_tokens !== undefined && u.total_tokens === u.total_input_tokens + output
  return { input: u.total_input_tokens, output: holdsThought ? output : output + (u.total_thought_tokens ?? 0) }
}

export type Models = AiEngine['models']

export interface GeminiOptions {
  /**
   * 'flex' sends the background calls (summaries, extraction, profiles) to the Flex tier: half the
   * price, answered in minutes instead of seconds, sometimes refused when Google is busy. Answers and
   * embeddings stay on the standard tier.
   */
  tier?: 'standard' | 'flex'
}

/** `models` swaps the defaults, for comparing models in eval/. */
export function createGemini(apiKey: string, record?: Recorder, models: Models = DEFAULTS, options: GeminiOptions = {}): AiEngine {
  if (!apiKey) throw new EngineError('Configure a chave do Gemini em Ajustes.', 'auth')
  return geminiOver(new GoogleGenAI({ apiKey }), record, models, options)
}

/** Flex is best effort: a busy moment is waited out for longer before the job is told. */
export const FLEX_WAITS = [15_000, 60_000, 180_000, 300_000]
export const FLEX_TIMEOUT_MS = 15 * 60_000
/**
 * A Flex call waits minutes in Google's queue (measured: about 5 min each), so throughput comes from
 * keeping many in flight; they count against the ordinary rate limit only.
 */
const FLEX_PARALLEL = 24

/** A busy or flaky moment is retried a few times before the job is told. */
export async function patiently<T>(call: () => Promise<T>, waits = [2000, 8000, 20000]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call()
    } catch (err) {
      const e = classify(err)
      const transient = e.code === 'quota' || e.code === 'network' || /erro 5\d\d/.test(e.message)
      if (!transient || attempt >= waits.length) throw e
      await new Promise((ok) => setTimeout(ok, waits[attempt]))
    }
  }
}

/** The engine over a client; tests pass a stub client with the real response shapes. */
export function geminiOver(ai: GoogleGenAI, record?: Recorder, GEMINI: Models = DEFAULTS, { tier = 'standard' }: GeminiOptions = {}): AiEngine {
  // a failed write must never fail (or be reported as) the call itself
  const note = (purpose: Purpose, model: string, tokens: UsageEntry['tokens'], flex = false) => {
    try {
      record?.({ purpose, model, tokens, ...(flex ? { tier: 'flex' as const } : {}) })
    } catch (err) {
      console.error('engine usage not recorded:', err instanceof Error ? err.message : err)
    }
  }

  return {
    models: GEMINI,

    parallel: () => (tier === 'flex' ? FLEX_PARALLEL : 4),

    async embed(texts, kind, purpose) {
      try {
        const res = await patiently(() => ai.models.embedContent({
          model: GEMINI.embed,
          // one {parts} object per input yields one embedding each
          contents: texts.map((t) => ({ parts: [{ text: embedText(t, kind) }] })),
          config: { outputDimensionality: GEMINI.embedDims },
        }))
        const u = res.usageMetadata
        note(purpose, GEMINI.embed, u?.promptTokenCount === undefined ? null : { input: u.promptTokenCount, output: 0 })
        const out = (res.embeddings ?? []).map((e) => Float32Array.from(e.values ?? []))
        if (out.length !== texts.length || out.some((v) => v.length !== GEMINI.embedDims))
          throw new EngineError(`embedding count/size mismatch (${out.length}/${texts.length})`, 'bad-output')
        return out
      } catch (err) {
        throw classify(err)
      }
    },

    async generateStructured({ system, prompt, schema, purpose }: { system: string; prompt: string; schema: JsonSchema; purpose: 'resumo' | 'extracao' | 'perfil' }) {
      const model = purpose === 'resumo' ? GEMINI.enrich : GEMINI.extract
      const flex = tier === 'flex'
      try {
        const interaction = await patiently(
          () =>
            ai.interactions.create(
              {
                model,
                system_instruction: system,
                input: prompt,
                response_format: { type: 'text', mime_type: 'application/json', schema },
                // private conversations: nothing kept server-side
                store: false,
                ...(flex ? { service_tier: 'flex' } : {}),
              },
              flex ? { timeout_ms: FLEX_TIMEOUT_MS } : undefined,
            ),
          flex ? FLEX_WAITS : undefined,
        )
        note(purpose, model, interactionTokens(interaction.usage), flex)
        const text = interaction.output_text
        if (!text) throw new EngineError('Gemini returned no text', 'bad-output')
        return JSON.parse(text)
      } catch (err) {
        if (err instanceof SyntaxError) throw new EngineError('Gemini returned invalid JSON', 'bad-output')
        throw classify(err)
      }
    },

    // Flex too for media: reading a voice note is background work like the extraction
    readMedia: (req) => readMediaWithGemini(ai, GEMINI_MEDIA, req, tier === 'flex', (tokens) => note('midia', GEMINI_MEDIA, tokens, tier === 'flex')),

    async *answerStream({ system, prompt }) {
      let started = false
      // cumulative totals; the last one seen is the call's
      let usage: InteractionUsage | undefined
      try {
        const stream = await ai.interactions.create({
          model: GEMINI.answer,
          system_instruction: system,
          input: prompt,
          stream: true,
          store: false,
          generation_config: { thinking_level: ANSWER_THINKING },
        })
        started = true
        for await (const event of stream) {
          if (event.event_type === 'interaction.completed') usage = event.interaction.usage ?? usage
          else if (event.event_type === 'step.stop') usage = event.usage ?? usage
          else if (event.event_type === 'step.delta') {
            usage = event.metadata?.total_usage ?? usage
            if (event.delta?.type === 'text') yield event.delta.text
          }
        }
      } catch (err) {
        throw classify(err)
      } finally {
        // also when the reader stops early or the stream breaks: the tokens so far were billed
        if (started) note('resposta', GEMINI.answer, interactionTokens(usage))
      }
    },
  }
}
