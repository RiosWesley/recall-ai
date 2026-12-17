// Reading media on this computer with Gemma 4 E4B and its audio and vision projector (llama-server
// --mmproj). Voice notes are heard in 30 s pieces; an image is seen as is (WebP and HEIC converted
// first); a video is a few frames described together plus the transcription of its sound.
import { readFileSync } from 'node:fs'
import { EngineError, type MediaReading, type MediaRequest } from '../engine.ts'
import { MEDIA_PROMPTS, NO_SPEECH } from '../mediaPrompts.ts'
import type { Tokens } from './client.ts'
import { chat, type ContentPart } from './client.ts'
import { storedModelId, type LocalModel } from './catalog.ts'
import { audioPieces, toJpeg, videoFrames } from './ffmpeg.ts'
import type { LocalHost } from './host.ts'

/** At most 30 minutes of a voice note, and 10 of a video's sound. */
const AUDIO_PIECES = 60
const VIDEO_AUDIO_PIECES = 20
const VIDEO_FRAMES = 6
/** room for 30 s of fast speech, or a description with the text of a busy screenshot */
const MAX_TOKENS = 1024

type Note = (tokens: Tokens | null) => void

async function ask(host: LocalHost, model: LocalModel, parts: ContentPart[], note: Note): Promise<string> {
  const r = await host.use(model, (base) => chat(base, { system: '', prompt: parts, templateKwargs: model.templateKwargs, maxTokens: MAX_TOKENS, temperature: 0.1 }))
  note(r.tokens)
  return r.text.trim()
}

const wav = (data: Buffer): ContentPart => ({ type: 'input_audio', input_audio: { data: data.toString('base64'), format: 'wav' } })
const jpeg = (data: Buffer, mime = 'image/jpeg'): ContentPart => ({ type: 'image_url', image_url: { url: `data:${mime};base64,${data.toString('base64')}` } })

async function transcribe(host: LocalHost, model: LocalModel, pieces: Buffer[], note: Note): Promise<string> {
  const texts: string[] = []
  // pieces in order, one at a time: a voice note is short and the server has few slots
  for (const p of pieces) {
    const t = await ask(host, model, [wav(p), { type: 'text', text: MEDIA_PROMPTS.audio }], note)
    if (t && t !== NO_SPEECH) texts.push(t)
  }
  return texts.join(' ')
}

export async function readMediaLocally(host: LocalHost, model: LocalModel, req: MediaRequest, note: Note): Promise<MediaReading> {
  const id = storedModelId(model)
  if (req.kind === 'audio') {
    const text = await transcribe(host, model, await audioPieces(req.path, AUDIO_PIECES), note)
    return { text: text || NO_SPEECH, model: id }
  }
  if (req.kind === 'image') {
    const image = /^image\/(jpeg|png)$/.test(req.mime) ? jpeg(readFileSync(req.path), req.mime) : jpeg(await toJpeg(req.path))
    const text = await ask(host, model, [image, { type: 'text', text: MEDIA_PROMPTS.image }], note)
    if (!text) throw new EngineError('O modelo local não descreveu a imagem.', 'bad-output')
    return { text, model: id }
  }
  const frames = await videoFrames(req.path, VIDEO_FRAMES)
  const seen = frames.length ? await ask(host, model, [...frames.map((f) => jpeg(f)), { type: 'text', text: MEDIA_PROMPTS.frames(frames.length) }], note) : ''
  const heard = await transcribe(host, model, await audioPieces(req.path, VIDEO_AUDIO_PIECES), note)
  if (!seen && !heard) throw new EngineError('O modelo local não conseguiu ler o vídeo.', 'bad-output')
  return { text: [seen, heard && `Fala: ${heard}`].filter(Boolean).join('\n'), model: id }
}
