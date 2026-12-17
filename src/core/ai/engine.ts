// The AI engine boundary. Gemini implements it today; a local engine can replace it.

/** JSON Schema subset the engines accept for structured output. */
export type JsonSchema = Record<string, unknown>

/** What a call is for, so spend can be shown per kind of work. */
export type Purpose = 'indexacao' | 'busca' | 'resumo' | 'extracao' | 'perfil' | 'resposta' | 'teste' | 'avaliacao' | 'midia'

/** A media file to read: audio is transcribed, an image or a video is described. */
export interface MediaRequest {
  kind: 'audio' | 'image' | 'video'
  /** the stored file */
  path: string
  mime: string
}

/** What a model read from a media file, and which model read it (stored next to the text). */
export interface MediaReading {
  text: string
  model: string
}

export interface AiEngine {
  /** identifies the model behind each capability, stored next to everything it produces */
  readonly models: { answer: string; extract: string; enrich: string; embed: string; embedDims: number }
  /** one vector per input; 'query' for search text, 'document' for stored chunks */
  embed(texts: string[], kind: 'query' | 'document', purpose: Purpose): Promise<Float32Array[]>
  /** JSON that the caller still validates; never trust its shape */
  generateStructured(req: { system: string; prompt: string; schema: JsonSchema; purpose: 'resumo' | 'extracao' | 'perfil' }): Promise<unknown>
  /** how many calls of this kind to keep in flight at once; jobs use 4 when absent */
  parallel?(purpose: 'resumo' | 'extracao' | 'perfil'): number
  /** streams the answer text (purpose 'resposta') */
  answerStream(req: { system: string; prompt: string }): AsyncIterable<string>
  /** transcribes or describes a media file (purpose 'midia'); absent when the engine cannot read media */
  readMedia?(req: MediaRequest): Promise<MediaReading>
}

export class EngineError extends Error {
  /** 'auth' means the key is missing or wrong: jobs wait instead of failing */
  readonly code: 'auth' | 'quota' | 'network' | 'bad-output' | 'other'
  constructor(message: string, code: 'auth' | 'quota' | 'network' | 'bad-output' | 'other') {
    super(message)
    this.code = code
  }
}

/** A tool the engine needs for some files is not installed (ffmpeg for local audio and video): those files wait for it. */
export class MissingToolError extends EngineError {
  constructor(message: string) {
    super(message, 'auth')
  }
}
