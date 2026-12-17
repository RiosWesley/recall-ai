// Gemini reads audio, images and videos directly (no conversion). Small files go inline; larger ones
// through the Files API, deleted right after the call (Google would keep them 48 hours otherwise).
import { readFileSync, statSync } from 'node:fs'
import type { GoogleGenAI } from '@google/genai'
import { EngineError, type MediaReading, type MediaRequest } from './engine.ts'
import { classify, FLEX_TIMEOUT_MS, FLEX_WAITS, interactionTokens, patiently } from './gemini.ts'
import { MEDIA_PROMPTS } from './mediaPrompts.ts'
import { createByteGate } from './byteGate.ts'
import type { UsageEntry } from './usage.ts'

/** The request limit is 20 MB including base64 (4/3 of the bytes) and the prompt. */
const INLINE_MAX = 14 * 1024 * 1024
/**
 * Bytes of inline files held at once across parallel calls (Flex keeps 24 in flight): each one is
 * held as the file and as base64 until its answer comes, so 24 large files would take about 1 GB.
 */
const inlineBytes = createByteGate(48 * 1024 * 1024)
const PROCESSING_POLL_MS = 2000
const PROCESSING_MAX_MS = 5 * 60_000

/** Output room: a few minutes of speech. */
const MAX_OUTPUT = 4096

type Note = (tokens: UsageEntry['tokens']) => void

/** `sent` gets the name of every file that reached Google, so each one is deleted even when a later step fails. */
async function uploaded(ai: GoogleGenAI, req: MediaRequest, sent: string[]) {
  const file = await ai.files.upload({ file: req.path, config: { mimeType: req.mime } })
  if (file.name) sent.push(file.name)
  // videos are processed before they can be used
  const until = Date.now() + PROCESSING_MAX_MS
  let f = file
  while (f.state === 'PROCESSING' && Date.now() < until) {
    await new Promise((ok) => setTimeout(ok, PROCESSING_POLL_MS))
    f = await ai.files.get({ name: file.name! })
  }
  if (f.state !== 'ACTIVE' && f.state !== undefined) throw new EngineError(`O Gemini não conseguiu abrir o arquivo (${f.state}).`, 'bad-output')
  return f
}

export async function readMediaWithGemini(ai: GoogleGenAI, model: string, req: MediaRequest, flex: boolean, note: Note): Promise<MediaReading> {
  const size = statSync(req.path).size
  const inline = size <= INLINE_MAX
  const sent: string[] = []
  const release = inline ? await inlineBytes.acquire(size) : () => {}
  try {
    let part: { data: string } | { uri: string }
    if (inline) part = { data: readFileSync(req.path).toString('base64') }
    else {
      const f = await patiently(() => uploaded(ai, req, sent))
      part = { uri: f.uri! }
    }
    const interaction = await patiently(
      () =>
        ai.interactions.create(
          {
            model,
            input: [{ type: 'text', text: MEDIA_PROMPTS[req.kind] }, { type: req.kind, mime_type: req.mime, ...part }],
            generation_config: { max_output_tokens: MAX_OUTPUT, temperature: 0.1 },
            // private conversations: nothing kept server-side
            store: false,
            ...(flex ? { service_tier: 'flex' as const } : {}),
          },
          flex ? { timeout_ms: FLEX_TIMEOUT_MS } : undefined,
        ),
      flex ? FLEX_WAITS : undefined,
    )
    note(interactionTokens(interaction.usage))
    const text = interaction.output_text?.trim()
    if (!text) throw new EngineError('O Gemini não devolveu texto para a mídia.', 'bad-output')
    return { text, model }
  } catch (err) {
    throw classify(err)
  } finally {
    release()
    for (const name of sent) await ai.files.delete({ name }).catch(() => {})
  }
}
