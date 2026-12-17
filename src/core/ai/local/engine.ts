// The AiEngine over llama-server. Structured output is constrained by the schema while decoding,
// so the JSON always parses unless the model ran out of room.
import { EngineError, type AiEngine, type JsonSchema, type MediaRequest, type Purpose } from '../engine.ts'
import type { Recorder } from '../usage.ts'
import { modelById, storedModelId, type LocalModel } from './catalog.ts'
import { chat, chatStream, embeddings, type Tokens } from './client.ts'
import type { LocalHost } from './host.ts'
import { readMediaLocally } from './media.ts'

export interface LocalChoice {
  answer: string
  extract: string
  enrich: string
  embed: string
  /** reads audio, images and videos; without it the engine reads no media */
  media?: string
}

/** Output room per kind of call: an extraction of a busy window can list many facts. */
const MAX_TOKENS = { resumo: 1024, extracao: 6144, perfil: 4096 } as const
/** An embedding input is cut here (EmbeddingGemma reads at most 2048 tokens). */
const EMBED_CHARS = 6000
const EMBED_BATCH = 16
/** extra output room for a model that thinks first */
const THINKING_TOKENS = 8192
const RETRY_TEMPERATURES = [0.2, 0.6, 0.9]

/** A busy server (503) or a restart in progress is tried again before the job is told. */
async function patiently<T>(call: () => Promise<T>, waits = [1000, 4000, 10000]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call()
    } catch (err) {
      if (!(err instanceof EngineError) || err.code !== 'network' || attempt >= waits.length) throw err
      await new Promise((ok) => setTimeout(ok, waits[attempt]))
    }
  }
}

/**
 * Tightens a schema for a small model, which the grammar then enforces: dates described as
 * AAAA-MM-DD get that pattern, and lists get a ceiling so a model stuck repeating itself stops.
 * The cloud model gets the schema as written.
 */
/** a real calendar date: a free four-digit year let a small model write years like 0217 */
const DATE = '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'

export function localSchema(schema: JsonSchema): JsonSchema {
  const s: JsonSchema = { ...schema }
  if (s.type === 'string' && typeof s.description === 'string' && s.description.startsWith('AAAA-MM-DD')) s.pattern = DATE
  else if (s.type === 'string' && !s.enum) s.maxLength ??= 600
  if (s.type === 'array' && s.items && typeof s.items === 'object') {
    const items = localSchema(s.items as JsonSchema)
    s.items = items
    s.maxItems ??= items.type === 'integer' ? 8 : items.type === 'object' ? 25 : 12
  }
  if (s.properties && typeof s.properties === 'object') {
    // the evidence first: a small model that has picked the messages writes a fact they hold up
    const entries = Object.entries(s.properties as Record<string, JsonSchema>).sort(([a], [b]) => Number(b === 'message_ids') - Number(a === 'message_ids'))
    s.properties = Object.fromEntries(entries.map(([k, v]) => [k, localSchema(v)]))
    if (Array.isArray(s.required)) s.required = [...(s.required as string[])].sort((a, b) => Number(b === 'message_ids') - Number(a === 'message_ids'))
  }
  return s
}

const pick = (id: string): LocalModel => {
  const m = modelById(id)
  if (!m) throw new EngineError(`Modelo local desconhecido: ${id}`, 'other')
  return m
}

export function createLocalEngine(host: LocalHost, choice: LocalChoice, record?: Recorder): AiEngine {
  const m = { answer: pick(choice.answer), extract: pick(choice.extract), enrich: pick(choice.enrich), embed: pick(choice.embed) }
  const media = choice.media ? pick(choice.media) : null
  if (m.embed.role !== 'embed' || !m.embed.dims) throw new EngineError(`${m.embed.label} não é um modelo de embeddings.`, 'other')
  const note = (purpose: Purpose, model: LocalModel, tokens: Tokens | null) => {
    try {
      record?.({ purpose, model: storedModelId(model), tokens })
    } catch (err) {
      console.error('engine usage not recorded:', err instanceof Error ? err.message : err)
    }
  }

  return {
    // as many as the server has slots: more would only queue there
    parallel: (purpose) => (purpose === 'resumo' ? m.enrich : m.extract).parallel,

    models: { answer: storedModelId(m.answer), extract: storedModelId(m.extract), enrich: storedModelId(m.enrich), embed: storedModelId(m.embed), embedDims: m.embed.dims },

    async embed(texts, kind, purpose) {
      const prefix = (kind === 'query' ? m.embed.queryPrefix : m.embed.documentPrefix) ?? ''
      const out: Float32Array[] = []
      for (let i = 0; i < texts.length; i += EMBED_BATCH) {
        const batch = texts.slice(i, i + EMBED_BATCH).map((t) => prefix + t.slice(0, EMBED_CHARS))
        const r = await patiently(() => host.use(m.embed, (base) => embeddings(base, batch)))
        note(purpose, m.embed, r.tokens === null ? null : { input: r.tokens, output: 0 })
        out.push(...r.vectors)
      }
      if (out.length !== texts.length || out.some((v) => v.length !== m.embed.dims))
        throw new EngineError(`embedding count/size mismatch (${out.length}/${texts.length})`, 'bad-output')
      return out
    },

    async generateStructured({ system, prompt, schema, purpose }) {
      const model = purpose === 'resumo' ? m.enrich : m.extract
      // a small model sometimes loops until it runs out of room: try again a little less greedy
      for (const temperature of RETRY_TEMPERATURES) {
        const r = await patiently(() =>
          host.use(model, (base) =>
            chat(base, { system, prompt, schema: localSchema(schema), templateKwargs: model.templateKwargs, maxTokens: MAX_TOKENS[purpose] + (model.thinking ? THINKING_TOKENS : 0), temperature }),
          ),
        )
        note(purpose, model, r.tokens)
        if (r.finish === 'length') continue
        try {
          return JSON.parse(r.text)
        } catch {
          continue
        }
      }
      throw new EngineError('O modelo local não conseguiu terminar a resposta.', 'bad-output')
    },

    ...(media ? { readMedia: (req: MediaRequest) => readMediaLocally(host, media, req, (t) => note('midia', media, t)) } : {}),

    async *answerStream({ system, prompt }) {
      const lease = await patiently(() => host.lease(m.answer))
      try {
        yield* chatStream(lease.base, { system, prompt, templateKwargs: m.answer.templateKwargs, maxTokens: 2048 }, (t) => note('resposta', m.answer, t))
      } finally {
        lease.release()
      }
    },
  }
}
