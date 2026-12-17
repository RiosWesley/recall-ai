// What the local engine can download: one llama.cpp release and the models measured for Recall.
// Sizes and SHA-256 come from the GitHub release API and the Hugging Face LFS pointers
// (checked 2026-12-17); a download that does not match both is thrown away.

export type Backend = 'cuda' | 'vulkan' | 'cpu'

export interface RemoteFile {
  url: string
  size: number
  sha256: string
}

export interface RuntimeBuild {
  tag: string
  backend: Backend
  /** zips extracted into the same folder (CUDA needs its runtime DLLs next to the server) */
  files: (RemoteFile & { name: string })[]
}

const release = (tag: string, name: string, size: number, sha256: string) => ({
  name,
  size,
  sha256,
  url: `https://github.com/ggml-org/llama.cpp/releases/download/${tag}/${name}`,
})

const TAG = 'b13404'

export const RUNTIMES: Record<Backend, RuntimeBuild> = {
  cuda: {
    tag: TAG,
    backend: 'cuda',
    files: [
      release(TAG, `llama-${TAG}-bin-win-cuda-12.4-x64.zip`, 390102118, '57f5f6d025e631743ab067e2264b2d0d437512c10cca85d558b279fb8ce05c7d'),
      release(TAG, 'cudart-llama-bin-win-cuda-12.4-x64.zip', 391443627, '8c79a9b226de4b3cacfd1f83d24f962d0773be79f1e7b75c6af4ded7e32ae1d6'),
    ],
  },
  vulkan: {
    tag: TAG,
    backend: 'vulkan',
    files: [release(TAG, `llama-${TAG}-bin-win-vulkan-x64.zip`, 30858122, 'ce83ddfb67d5d679714be908777af1915d6bd4dcb102b6265e993a3faa722a1e')],
  },
  cpu: {
    tag: TAG,
    backend: 'cpu',
    files: [release(TAG, `llama-${TAG}-bin-win-cpu-x64.zip`, 27546586, '0a0c49b73acb53d6dbe9724086c2615171fe961c7845a746e9553b7a141ae686')],
  },
}

export interface LocalModel extends RemoteFile {
  /** stored next to everything the model produces: 'local/<id>' */
  id: string
  /** shown in Ajustes */
  label: string
  file: string
  role: 'chat' | 'embed'
  /** tokens of context per parallel slot the server is started with */
  ctxPerSlot: number
  /** parallel slots: requests the server decodes together */
  parallel: number
  /** embeddings: vector size, and the text prefixes the model was trained with */
  dims?: number
  queryPrefix?: string
  documentPrefix?: string
  /** extra fields the chat template takes (turning off a model's thinking) */
  templateKwargs?: Record<string, unknown>
  /** reasons before answering: needs room for the thinking on top of the answer */
  thinking?: boolean
  /** the projector that lets the model see images and hear audio (llama.cpp --mmproj), downloaded with it */
  mmproj?: RemoteFile & { file: string }
}

const hf = (repo: string, file: string, size: number, sha256: string): RemoteFile & { file: string } => ({
  file,
  size,
  sha256,
  url: `https://huggingface.co/${repo}/resolve/main/${file}`,
})

// Measured with eval/score.ts against the Gemini baseline (docs/motor-local.md). Rejected there:
// LFM2.5 1.2B and 8B-A1B, Qwen3.5 4B (with and without thinking). Gemma 4 E4B is one file; the
// two entries only turn its thinking on or off, and share one server.
export const MODELS: LocalModel[] = [
  {
    id: 'gemma-4-e4b',
    label: 'Gemma 4 E4B',
    role: 'chat',
    ctxPerSlot: 32768,
    parallel: 4,
    // Gemma 4 thinks by default when there is a system prompt
    templateKwargs: { enable_thinking: false },
    ...hf('unsloth/gemma-4-E4B-it-GGUF', 'gemma-4-E4B-it-Q4_K_M.gguf', 4977171584, '85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87'),
  },
  {
    id: 'gemma-4-e4b-thinking',
    label: 'Gemma 4 E4B (pensando)',
    role: 'chat',
    ctxPerSlot: 32768,
    parallel: 4,
    templateKwargs: { enable_thinking: true },
    thinking: true,
    ...hf('unsloth/gemma-4-E4B-it-GGUF', 'gemma-4-E4B-it-Q4_K_M.gguf', 4977171584, '85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87'),
  },
  {
    // the same Gemma file with its audio and vision projector (docs/midia.md): reads voice notes, photos
    // and video frames. A server of its own, with fewer and shorter slots: one media file per request.
    id: 'gemma-4-e4b-media',
    label: 'Gemma 4 E4B (áudio e imagem)',
    role: 'chat',
    ctxPerSlot: 16384,
    parallel: 2,
    templateKwargs: { enable_thinking: false },
    ...hf('unsloth/gemma-4-E4B-it-GGUF', 'gemma-4-E4B-it-Q4_K_M.gguf', 4977171584, '85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87'),
    mmproj: hf('ggml-org/gemma-4-E4B-it-GGUF', 'mmproj-gemma-4-E4B-it-Q8_0.gguf', 559874848, '9257f21a0f5358204b4a612cff83fad2e56412f4f607f0049331ce60c0cf9d34'),
  },
  {
    id: 'embeddinggemma-300m',
    label: 'EmbeddingGemma 300M',
    role: 'embed',
    ctxPerSlot: 2048,
    parallel: 4,
    dims: 768,
    queryPrefix: 'task: search result | query: ',
    documentPrefix: 'title: none | text: ',
    ...hf('ggml-org/embeddinggemma-300M-GGUF', 'embeddinggemma-300M-Q8_0.gguf', 333590944, 'b5ce9d77a3fc4b3b39ccb5643c36777911cc4eb46a66962eadfa3f5f60490d63'),
  },
]

/**
 * ffmpeg turns voice notes into the 16 kHz WAV the local model hears and takes frames out of videos.
 * The essentials build of gyan.dev (GPL), pinned to a release; only bin/ is kept. Not needed in the cloud.
 */
export const FFMPEG = {
  version: '9.1',
  name: 'ffmpeg-9.1-essentials_build.zip',
  url: 'https://github.com/GyanD/codexffmpeg/releases/download/9.1/ffmpeg-9.1-essentials_build.zip',
  size: 119467219,
  sha256: 'b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd',
}

/** Two catalog entries load the same server when they share the file and the projector. */
export const serverKey = (m: LocalModel) => `${m.file}|${m.mmproj?.file ?? ''}`

export const modelById = (id: string) => MODELS.find((m) => m.id === id)
/** The id stored in the database next to what the model made; never collides with a cloud model's. */
export const storedModelId = (m: LocalModel) => `local/${m.id}`
/** True for what a local model made (or will make): prompts and limits differ for small models. */
export const isLocalModel = (stored: string) => stored.startsWith('local/')
