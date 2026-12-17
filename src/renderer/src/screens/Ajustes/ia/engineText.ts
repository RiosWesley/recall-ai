// Words for the engine modes and where work runs, shared by Ajustes, Processamento and the shell.
// The trade-offs are the measurements in docs/motor-local.md (17,7 mil mensagens, RTX 3070).
import type { EngineMode, EngineStatus, EngineWork, JobKind, UiEngineRoute } from '../../../../../shared/api.ts'

export const WORK_LABEL: Record<EngineWork, string> = {
  resposta: 'Respostas',
  extracao: 'Fatos',
  resumo: 'Resumos',
  perfil: 'Perfis',
  busca: 'Busca',
  midia: 'Mídia',
}

/** The kind of work each queued job does, to say where it runs. */
export const JOB_WORK: Partial<Record<JobKind, EngineWork>> = {
  media: 'midia',
  embed: 'busca',
  extract: 'extracao',
  summarize: 'resumo',
  profile: 'perfil',
}

export interface ModeInfo {
  mode: EngineMode
  name: string
  /** the trade-off in one line */
  line: string
  quality: string
  speed: string
  cost: string
}

export const MODES: ModeInfo[] = [
  {
    mode: 'nuvem',
    name: 'Nuvem',
    line: 'Tudo no Gemini. A melhor leitura e as melhores respostas, e a mais rápida; as conversas vão para o Google.',
    quality: 'a melhor',
    speed: 'cerca de 1.800 mensagens por minuto',
    cost: 'US$ 1,60 a 1,90 por 17 mil mensagens; US$ 0,009 por pergunta',
  },
  {
    mode: 'misto',
    name: 'Misto',
    line: 'Fatos, resumos e perfis no Gemini Flex, pela metade do preço e mais devagar; respostas no Gemini; a busca roda aqui.',
    quality: 'igual à nuvem',
    speed: 'cerca de 530 mensagens por minuto',
    cost: 'US$ 0,75 a 0,90 por 17 mil mensagens; perguntas como na nuvem',
  },
  {
    mode: 'local',
    name: 'Local',
    line: 'Tudo neste computador, nada sai daqui e não custa nada. Lê pior e acerta bem menos respostas que o Gemini.',
    quality: 'respostas certas em 45% das perguntas medidas (Gemini: 85%)',
    speed: 'cerca de 450 mensagens por minuto nesta placa; respostas em uns 3 s',
    cost: 'zero; usa a placa de vídeo e cerca de 7 GB de disco',
  },
]

export const modeInfo = (mode: EngineMode) => MODES.find((m) => m.mode === mode)!

/** Big words over the section: the mode and whether it can run. */
export function heroTitle(s: EngineStatus): string {
  if (s.missing === 'chave') return s.mode === 'nuvem' ? 'Gemini sem chave' : 'Misto sem chave'
  if (s.missing) return 'Falta o motor local'
  return s.mode === 'nuvem' ? 'Gemini conectado' : s.mode === 'misto' ? 'Misto: nuvem e este computador' : 'Tudo neste computador'
}

/** A few words for nav hints and side panels. */
export function shortState(s: EngineStatus): string {
  if (s.missing === 'chave') return 'Gemini sem chave'
  if (s.missing) return 'Falta o motor local'
  return s.mode === 'nuvem' ? 'Gemini conectado' : s.mode === 'misto' ? 'Misto, nuvem e local' : 'Local, neste computador'
}

/** "Esperando ..." for the queue, by what is missing. */
export const waitingLabel = (s: EngineStatus | undefined) =>
  !s || s.missing === 'chave' ? 'Esperando a chave do Gemini' : s.missing ? 'Esperando o motor local' : 'Esperando o motor de IA'

/** Where a route runs, in words: "neste computador", "no Gemini Flex". */
export const whereText = (r: UiEngineRoute) => (r.where === 'local' ? 'neste computador' : r.flex ? 'no Gemini Flex' : 'no Gemini')

const gbFmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** Bytes as "5,0 GB"; small files in MB. */
export const bytes = (n: number) => (n < 1e9 ? `${Math.round(n / 1e6)} MB` : `${gbFmt.format(n / 1e9)} GB`)
