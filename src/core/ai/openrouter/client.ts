// OpenRouter's OpenAI-compatible chat API: one structured call and one streamed call. Every failure
// leaves here as an EngineError; every finished call reports who served it, its tokens and its cost.
import { EngineError, type JsonSchema } from '../engine.ts'

export const OPENROUTER_BASE = 'https://openrouter.ai/api/v1'

/** 'off' asks for no thinking at all; the others are OpenRouter's reasoning effort levels. */
export type Reasoning = 'off' | 'low' | 'medium' | 'high'

export interface ChatRequest {
  model: string
  system: string
  prompt: string
  schema?: JsonSchema
  reasoning: Reasoning
  maxTokens?: number
  /** OpenRouter provider routing preferences, sent as given */
  provider: Record<string, unknown>
}

/** What one finished call cost, as OpenRouter reported it. */
export interface CallUsage {
  provider: string | null
  input: number
  output: number
  /** thinking tokens, already inside `output` */
  reasoning: number
  /** input tokens read from the provider's prompt cache, already inside `input` */
  cached: number
  /** dollars charged to the key; null when the response had no cost */
  costUsd: number | null
}

interface RawUsage {
  prompt_tokens?: number
  completion_tokens?: number
  cost?: number
  completion_tokens_details?: { reasoning_tokens?: number }
  prompt_tokens_details?: { cached_tokens?: number }
}

export const usageOf = (u: RawUsage | undefined, provider: string | null): CallUsage | null =>
  u?.prompt_tokens === undefined
    ? null
    : { provider, input: u.prompt_tokens, output: u.completion_tokens ?? 0, reasoning: u.completion_tokens_details?.reasoning_tokens ?? 0, cached: u.prompt_tokens_details?.cached_tokens ?? 0, costUsd: typeof u.cost === 'number' ? u.cost : null }

/**
 * Closes every object of the schema (no properties beyond the listed ones), as strict structured
 * output expects. Optional properties stay optional: the caller still validates the result.
 */
export function strictSchema(schema: JsonSchema): JsonSchema {
  const s: JsonSchema = { ...schema }
  if (s.type === 'object' && s.properties && typeof s.properties === 'object') {
    s.properties = Object.fromEntries(Object.entries(s.properties as Record<string, JsonSchema>).map(([k, v]) => [k, strictSchema(v)]))
    s.additionalProperties = false
  }
  if (s.type === 'array' && s.items && typeof s.items === 'object') s.items = strictSchema(s.items as JsonSchema)
  return s
}

export const requestBody = (r: ChatRequest, stream: boolean) => ({
  model: r.model,
  messages: [...(r.system ? [{ role: 'system', content: r.system }] : []), { role: 'user', content: r.prompt }],
  stream,
  ...(r.maxTokens ? { max_tokens: r.maxTokens } : {}),
  reasoning: r.reasoning === 'off' ? { effort: 'none', exclude: true } : { effort: r.reasoning, exclude: true },
  ...(r.schema ? { response_format: { type: 'json_schema', json_schema: { name: 'saida', strict: true, schema: strictSchema(r.schema) } } } : {}),
  provider: r.provider,
  usage: { include: true },
})

/** HTTP status (or a missing response) to the engine's error codes. */
export function classifyStatus(status: number | null, text: string): EngineError {
  if (status === null) return new EngineError(`Sem conexão com o OpenRouter: ${text}`, 'network')
  if (status === 401 || status === 403) return new EngineError('Chave do OpenRouter recusada.', 'auth')
  if (status === 402) return new EngineError('Sem créditos no OpenRouter.', 'quota')
  if (status === 429) return new EngineError('Limite de uso do OpenRouter atingido. Tente mais tarde.', 'quota')
  // 408 and 5xx: the chosen provider was slow or failed; another try may land elsewhere
  if (status === 408 || status >= 500) return new EngineError(`OpenRouter respondeu com erro ${status}: ${text}`, 'network')
  return new EngineError(`OpenRouter respondeu com erro ${status}: ${text}`, 'other')
}

// a generic title only: nothing that names the app's owner goes out with the calls
const headers = (key: string) => ({ authorization: `Bearer ${key}`, 'content-type': 'application/json', 'x-title': 'eval' })

async function post(key: string, body: unknown, signal: AbortSignal): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`${OPENROUTER_BASE}/chat/completions`, { method: 'POST', headers: headers(key), body: JSON.stringify(body), signal })
  } catch (err) {
    throw classifyStatus(null, err instanceof Error ? err.message : String(err))
  }
  if (res.ok) return res
  throw classifyStatus(res.status, (await res.text().catch(() => '')).slice(0, 300))
}

/**
 * Checks a key without spending: OpenRouter's key endpoint answers with the key's usage and limit.
 * Resolves with the dollars left on the key's own limit (null when it has none).
 */
export async function checkKey(key: string, timeoutMs = 15_000): Promise<{ limitLeftUsd: number | null }> {
  let res: Response
  try {
    res = await fetch(`${OPENROUTER_BASE}/key`, { headers: headers(key), signal: AbortSignal.timeout(timeoutMs) })
  } catch (err) {
    throw classifyStatus(null, err instanceof Error ? err.message : String(err))
  }
  if (!res.ok) throw classifyStatus(res.status, (await res.text().catch(() => '')).slice(0, 300))
  const json = (await res.json().catch(() => ({}))) as { data?: { limit_remaining?: number | null } }
  const left = json.data?.limit_remaining
  return { limitLeftUsd: typeof left === 'number' ? left : null }
}

/** An error inside a 200 response: OpenRouter passes the provider's failure along this way. */
const bodyError = (e: { code?: number | string; message?: string } | undefined) =>
  e ? classifyStatus(typeof e.code === 'number' ? e.code : 502, e.message ?? 'erro do provedor') : null

export async function chat(key: string, r: ChatRequest, timeoutMs = 240_000): Promise<{ text: string; finish: string | null; usage: CallUsage | null }> {
  const res = await post(key, requestBody(r, false), AbortSignal.timeout(timeoutMs))
  let json: {
    provider?: string
    error?: { code?: number; message?: string }
    choices?: { message?: { content?: string | null }; finish_reason?: string; error?: { code?: number; message?: string } }[]
    usage?: RawUsage
  }
  try {
    json = await res.json()
  } catch (err) {
    throw classifyStatus(null, `resposta cortada: ${err instanceof Error ? err.message : String(err)}`)
  }
  const failed = bodyError(json.error ?? json.choices?.[0]?.error)
  if (failed) throw failed
  const choice = json.choices?.[0]
  return { text: choice?.message?.content ?? '', finish: choice?.finish_reason ?? null, usage: usageOf(json.usage, json.provider ?? null) }
}

/** Yields text pieces; `onDone` gets the usage once the stream ends, also when the reader stops early. */
export async function* chatStream(key: string, r: ChatRequest, onDone: (u: CallUsage | null) => void): AsyncIterable<string> {
  const controller = new AbortController()
  let usage: CallUsage | null = null
  try {
    const res = await post(key, requestBody(r, true), controller.signal)
    yield* sseText(res.body as unknown as AsyncIterable<Uint8Array>, (u) => (usage = u))
  } catch (err) {
    if (err instanceof EngineError) throw err
    throw new EngineError(`O OpenRouter parou no meio da resposta: ${err instanceof Error ? err.message : String(err)}`, 'network')
  } finally {
    controller.abort()
    onDone(usage)
  }
}

/** Parses the server-sent events of a streamed completion: text deltas out, usage to `onUsage`. */
export async function* sseText(body: AsyncIterable<Uint8Array>, onUsage: (u: CallUsage) => void): AsyncIterable<string> {
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true })
    let nl: number
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      // lines starting with ':' are keep-alive comments
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (data === '[DONE]') return
      const ev = JSON.parse(data) as { provider?: string; error?: { code?: number; message?: string }; choices?: { delta?: { content?: string | null } }[]; usage?: RawUsage }
      const failed = bodyError(ev.error)
      if (failed) throw failed
      const u = usageOf(ev.usage, ev.provider ?? null)
      if (u) onUsage(u)
      const piece = ev.choices?.[0]?.delta?.content
      if (piece) yield piece
    }
  }
}
