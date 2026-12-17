// Words for the engine modes and where work runs, shared by Ajustes, Processamento and the shell.
// The modes themselves (names, trade-offs, needs) live in src/shared/engineModes.ts.
import type { EngineStatus, EngineWork, JobKind, UiEngineRoute } from '../../../../../shared/api.ts'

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

import { KEY_PROVIDERS, modeInfo } from '../../../../../shared/engineModes.ts'

export { MODES, modeInfo, type ModeInfo } from '../../../../../shared/engineModes.ts'

/** "Gemini" or "OpenRouter": whose key the chosen mode needs. */
export const keyName = (s: EngineStatus) => KEY_PROVIDERS[s.keyFor ?? 'gemini'].name

/** Big words over the section: the mode and whether it can run. */
export function heroTitle(s: EngineStatus): string {
  if (s.missing === 'chave') return s.mode === 'nuvem' ? 'Gemini sem chave' : `${modeInfo(s.mode).name} sem chave`
  if (s.missing) return 'Falta o motor local'
  if (s.mode === 'economico') return 'Econômico: OpenRouter e este computador'
  return s.mode === 'nuvem' ? 'Gemini conectado' : s.mode === 'misto' ? 'Misto: nuvem e este computador' : 'Tudo neste computador'
}

/** A few words for nav hints and side panels. */
export function shortState(s: EngineStatus): string {
  if (s.missing === 'chave') return `${keyName(s)} sem chave`
  if (s.missing) return 'Falta o motor local'
  if (s.mode === 'economico') return 'Econômico, OpenRouter e local'
  return s.mode === 'nuvem' ? 'Gemini conectado' : s.mode === 'misto' ? 'Misto, nuvem e local' : 'Local, neste computador'
}

/** "Esperando ..." for the queue, by what is missing. */
export const waitingLabel = (s: EngineStatus | undefined) =>
  !s || s.missing === 'chave' ? `Esperando a chave do ${s ? keyName(s) : 'motor'}` : s.missing ? 'Esperando o motor local' : 'Esperando o motor de IA'

/** Audio, photos and videos are read on this computer in the chosen mode (so its reader matters). */
export const mediaReadHere = (s: EngineStatus) => s.routes.some((r) => r.work === 'midia' && r.where === 'local')

/** Where a route runs, in words: "neste computador", "no Gemini Flex". */
export const whereText = (r: UiEngineRoute) => (r.where === 'local' ? 'neste computador' : r.where === 'openrouter' ? 'no OpenRouter' : r.flex ? 'no Gemini Flex' : 'no Gemini')

const gbFmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** Bytes as "5,0 GB"; small files in MB. */
export const bytes = (n: number) => (n < 1e9 ? `${Math.round(n / 1e6)} MB` : `${gbFmt.format(n / 1e9)} GB`)
