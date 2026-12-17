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
  /** KV cache type when f16 would not fit (full-attention models with many slots) */
  kvCache?: 'q8_0'
}

const hf = (repo: string, file: string, size: number, sha256: string): RemoteFile & { file: string } => ({
  file,
  size,
  sha256,
  url: `https://huggingface.co/${repo}/resolve/main/${file}`,
})

export const MODELS: LocalModel[] = [
  {
    id: 'lfm2.5-1.2b-instruct',
    label: 'LFM2.5 1.2B Instruct',
    role: 'chat',
    ctxPerSlot: 32768,
    parallel: 4,
    ...hf('LiquidAI/LFM2.5-1.2B-Instruct-GGUF', 'LFM2.5-1.2B-Instruct-Q4_K_M.gguf', 730895168, 'b1b3de114215d9507409a662a501a631095a479a419584e8a2ded6304b19b4f5'),
  },
  {
    id: 'qwen3.5-4b',
    label: 'Qwen3.5 4B',
    role: 'chat',
    ctxPerSlot: 32768,
    parallel: 4,
    templateKwargs: { enable_thinking: false },
    ...hf('unsloth/Qwen3.5-4B-GGUF', 'Qwen3.5-4B-Q4_K_M.gguf', 2740937888, '00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4'),
  },
  {
    id: 'qwen3.5-4b-thinking',
    label: 'Qwen3.5 4B (pensando)',
    role: 'chat',
    ctxPerSlot: 32768,
    parallel: 4,
    templateKwargs: { enable_thinking: true },
    thinking: true,
    ...hf('unsloth/Qwen3.5-4B-GGUF', 'Qwen3.5-4B-Q4_K_M.gguf', 2740937888, '00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4'),
  },
  {
    id: 'qwen3-4b-instruct-2507',
    label: 'Qwen3 4B Instruct 2507',
    role: 'chat',
    ctxPerSlot: 12288,
    parallel: 4,
    ...hf('unsloth/Qwen3-4B-Instruct-2507-GGUF', 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf', 2497281120, '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'),
  },
  {
    id: 'lfm2.5-8b-a1b',
    label: 'LFM2.5 8B A1B',
    role: 'chat',
    ctxPerSlot: 16384,
    parallel: 4,
    ...hf('LiquidAI/LFM2.5-8B-A1B-GGUF', 'LFM2.5-8B-A1B-Q4_K_M.gguf', 5155564768, '4923ec14f06b968b74d663e5949867d2d9c3bf13a20b8be1a9f9af39989b2bb0'),
  },
  {
    id: 'gemma-4-e4b',
    label: 'Gemma 4 E4B',
    role: 'chat',
    ctxPerSlot: 32768,
    parallel: 4,
    ...hf('unsloth/gemma-4-E4B-it-GGUF', 'gemma-4-E4B-it-Q4_K_M.gguf', 4977171584, '85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87'),
  },
  {
    id: 'gemma-4-e4b-thinking',
    label: 'Gemma 4 E4B (pensando)',
    role: 'chat',
    ctxPerSlot: 32768,
    parallel: 4,
    thinking: true,
    ...hf('unsloth/gemma-4-E4B-it-GGUF', 'gemma-4-E4B-it-Q4_K_M.gguf', 4977171584, '85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87'),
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

export const modelById = (id: string) => MODELS.find((m) => m.id === id)
/** The id stored in the database next to what the model made; never collides with a cloud model's. */
export const storedModelId = (m: LocalModel) => `local/${m.id}`
/** True for what a local model made (or will make): prompts and limits differ for small models. */
export const isLocalModel = (stored: string) => stored.startsWith('local/')
