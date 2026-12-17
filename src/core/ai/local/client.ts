// The OpenAI-compatible HTTP API of llama-server: structured chat, streamed chat and embeddings.
// Every failure leaves here as an EngineError.
import { EngineError, type JsonSchema } from '../engine.ts'

export interface Tokens {
  input: number
  output: number
}

/** A piece of a user message: text, an image (data URL) or a WAV clip (base64). */
export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'input_audio'; input_audio: { data: string; format: 'wav' } }

interface ChatRequest {
  /** empty: no system message */
  system: string
  prompt: string | ContentPart[]
  /** constrains decoding: the server turns the schema into a grammar */
  schema?: JsonSchema
  templateKwargs?: Record<string, unknown>
  maxTokens?: number
  temperature?: number
}

const body = (r: ChatRequest, stream: boolean) =>
  JSON.stringify({
    messages: [...(r.system ? [{ role: 'system', content: r.system }] : []), { role: 'user', content: r.prompt }],
    stream,
    ...(stream ? { stream_options: { include_usage: true } } : {}),
    temperature: r.temperature ?? 0.2,
    max_tokens: r.maxTokens ?? 4096,
    ...(r.schema ? { response_format: { type: 'json_schema', json_schema: { name: 'saida', strict: true, schema: r.schema } } } : {}),
    ...(r.templateKwargs ? { chat_template_kwargs: r.templateKwargs } : {}),
  })

async function post(url: string, payload: string, signal?: AbortSignal): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload, signal })
  } catch (err) {
    throw new EngineError(`Sem resposta do motor local: ${err instanceof Error ? err.message : String(err)}`, 'network')
  }
  if (res.ok) return res
  const text = (await res.text().catch(() => '')).slice(0, 300)
  // 503: still loading or every slot busy for too long; worth another try
  if (res.status === 503) throw new EngineError(`Motor local ocupado: ${text}`, 'network')
  if (res.status === 400 && /context|too large|exceed/i.test(text)) throw new EngineError(`Texto grande demais para o modelo local: ${text}`, 'bad-output')
  throw new EngineError(`Motor local respondeu com erro ${res.status}: ${text}`, 'other')
}

const usageOf = (u: { prompt_tokens?: number; completion_tokens?: number } | undefined): Tokens | null =>
  u?.prompt_tokens === undefined ? null : { input: u.prompt_tokens, output: u.completion_tokens ?? 0 }

export async function chat(base: string, r: ChatRequest): Promise<{ text: string; tokens: Tokens | null; finish: string | null }> {
  const res = await post(`${base}/v1/chat/completions`, body(r, false))
  const json = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } }
  const choice = json.choices?.[0]
  return { text: choice?.message?.content ?? '', tokens: usageOf(json.usage), finish: choice?.finish_reason ?? null }
}

/** Yields text pieces; `onDone` gets the token counts once the stream ends, also when the reader stops early. */
export async function* chatStream(base: string, r: ChatRequest, onDone: (t: Tokens | null) => void): AsyncIterable<string> {
  const controller = new AbortController()
  const res = await post(`${base}/v1/chat/completions`, body(r, true), controller.signal)
  let tokens: Tokens | null = null
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      buffer += decoder.decode(chunk, { stream: true })
      let nl: number
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim()
        buffer = buffer.slice(nl + 1)
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') return
        const ev = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } }
        tokens = usageOf(ev.usage) ?? tokens
        const piece = ev.choices?.[0]?.delta?.content
        if (piece) yield piece
      }
    }
  } catch (err) {
    if (err instanceof EngineError) throw err
    throw new EngineError(`O motor local parou no meio da resposta: ${err instanceof Error ? err.message : String(err)}`, 'network')
  } finally {
    controller.abort()
    onDone(tokens)
  }
}

export async function embeddings(base: string, input: string[]): Promise<{ vectors: Float32Array[]; tokens: number | null }> {
  const res = await post(`${base}/v1/embeddings`, JSON.stringify({ input, encoding_format: 'float' }))
  const json = (await res.json()) as { data?: { index: number; embedding: number[] }[]; usage?: { prompt_tokens?: number } }
  const rows = [...(json.data ?? [])].sort((a, b) => a.index - b.index)
  return { vectors: rows.map((d) => normalize(Float32Array.from(d.embedding))), tokens: json.usage?.prompt_tokens ?? null }
}

/** Unit length, so a dot product is the cosine, as search assumes. */
export function normalize(v: Float32Array): Float32Array {
  const n = Math.hypot(...v) || 1
  return v.map((x) => x / n)
}
