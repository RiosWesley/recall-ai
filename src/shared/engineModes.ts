// The engine modes as a person chooses them: name, the trade-off in one line, the measured quality,
// speed and cost, and what each needs (which key, which downloads). One module for every screen that
// names a mode: Ajustes, the first-run flow, Processamento and Importar. No Electron, no Node.
// Numbers: docs/motor-openrouter.md (Gemini and DeepSeek, 17.675 real messages, 2026-12-17) and
// docs/motor-local.md (local, RTX 3070). Estimates of cost and time live in ./estimate.ts.
import type { EngineMode } from '../core/ai/modeIds.ts'

export type { EngineMode }
export { ENGINE_MODES, DEFAULT_MODE } from '../core/ai/modeIds.ts'

/** Whose API key a mode needs. The key IPC takes one of these ids and the key. */
export type KeyProvider = 'gemini' | 'openrouter'

export const KEY_PROVIDERS: Record<KeyProvider, { name: string; env: string; hint: string; site: string; url: string }> = {
  gemini: {
    name: 'Gemini',
    env: 'GEMINI_API_KEY',
    hint: 'Crie a chave em aistudio.google.com, em "Get API key".',
    site: 'aistudio.google.com › Get API key',
    url: 'https://aistudio.google.com/apikey',
  },
  openrouter: {
    name: 'OpenRouter',
    env: 'OPENROUTER_API_KEY',
    hint: 'Crie a chave em openrouter.ai, em "Keys", e ponha alguns dólares de crédito na conta.',
    site: 'openrouter.ai › Keys',
    url: 'https://openrouter.ai/settings/keys',
  },
}

export interface ModeNeeds {
  /** the key the mode cannot run without; null: none */
  key: KeyProvider | null
  /** what must be downloaded to this computer before it runs: nothing, the search model, or every local model */
  downloads: 'nada' | 'busca' | 'tudo'
  /** the same, in words, with the size */
  downloadText: string | null
  /** how audio, photos and videos are read in this mode */
  media: string
}

/** The chooser's compact values: a word or two each, and the weak point as a short label. */
export interface ModeShort {
  quality: string
  speed: string
  cost: string
  weak?: string
}

export interface ModeInfo {
  mode: EngineMode
  name: string
  /** the trade-off in one short line (about 12 words at most) */
  line: string
  short: ModeShort
  /** the measured detail, in a sentence each (behind "Ver detalhes") */
  quality: string
  speed: string
  cost: string
  needs: ModeNeeds
  /** the one suggested to someone starting out */
  recommended?: boolean
}

export const MODES: ModeInfo[] = [
  {
    mode: 'economico',
    name: 'Econômico',
    line: 'DeepSeek pelo OpenRouter, sem retenção de dados; busca neste computador.',
    short: { quality: 'alta', speed: 'média', cost: 'US$ 0,03 a 0,05 por mil mensagens', weak: 'Respostas um pouco mais fracas' },
    quality: 'acha mais fatos e resumos que o Gemini; respostas certas em 82% das perguntas medidas (Gemini: 86%), mais fraco no que mudou com o tempo',
    speed: 'cerca de 270 a 530 mensagens por minuto',
    cost: 'US$ 0,025 a 0,047 por 1.000 mensagens; menos de US$ 0,001 por pergunta',
    needs: {
      key: 'openrouter',
      downloads: 'busca',
      downloadText: 'o motor local e o modelo de busca (cerca de 1,1 GB)',
      media: 'neste computador com o leitor de mídia; sem ele, no Gemini se houver a chave; senão a mídia espera',
    },
    recommended: true,
  },
  {
    mode: 'nuvem',
    name: 'Nuvem',
    line: 'Tudo no Gemini, do Google.',
    short: { quality: 'a melhor', speed: 'rápida', cost: 'US$ 0,15 por mil mensagens', weak: 'Preço dobra em 2027' },
    quality: 'respostas certas em 86% das perguntas medidas; a melhor no que mudou com o tempo',
    speed: 'cerca de 900 mensagens por minuto',
    cost: 'US$ 0,15 por 1.000 mensagens; US$ 0,008 por pergunta (o preço do Gemini dobra em 2027)',
    needs: { key: 'gemini', downloads: 'nada', downloadText: null, media: 'no Gemini' },
  },
  {
    mode: 'misto',
    name: 'Misto',
    line: 'Gemini Flex pela metade do preço; busca neste computador.',
    short: { quality: 'a melhor', speed: 'média', cost: 'US$ 0,08 por mil mensagens', weak: 'Preço dobra em 2027' },
    quality: 'igual à nuvem',
    speed: 'cerca de 530 mensagens por minuto',
    cost: 'cerca de US$ 0,075 por 1.000 mensagens; perguntas como na nuvem',
    needs: {
      key: 'gemini',
      downloads: 'busca',
      downloadText: 'o motor local e o modelo de busca (cerca de 1,1 GB)',
      media: 'no Gemini Flex',
    },
  },
  {
    mode: 'local',
    name: 'Local',
    line: 'Tudo neste computador; nada sai daqui.',
    short: { quality: 'baixa', speed: 'média', cost: 'grátis', weak: 'Precisa de placa de vídeo e 7 GB' },
    quality: 'respostas certas em 45% das perguntas medidas (Gemini: 85%)',
    speed: 'cerca de 450 mensagens por minuto numa RTX 3070; respostas em uns 3 s',
    cost: 'zero; usa a placa de vídeo e cerca de 7 GB de disco',
    needs: {
      key: null,
      downloads: 'tudo',
      downloadText: 'o motor local e os modelos (cerca de 7 GB)',
      media: 'neste computador, com o leitor de mídia (opcional)',
    },
  },
]

export const modeInfo = (mode: EngineMode) => MODES.find((m) => m.mode === mode)!
