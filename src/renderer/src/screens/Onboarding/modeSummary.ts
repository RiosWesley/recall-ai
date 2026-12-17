// The short view of each mode for the first-run choice: one line and compact labelled values. The
// long texts stay in shared/engineModes.ts (shown behind "Ver detalhes"); the cost comes from the
// measured rates in shared/estimate.ts, so no number is written twice.
import type { EngineMode } from '../../../../shared/api.ts'
import { MEASURED } from '../../../../shared/estimate.ts'

export interface ModeSummary {
  line: string
  quality: string
  speed: string
  privacy: string
  /** the honest weak point, as a short label */
  weak: string | null
}

const SUMMARY: Record<EngineMode, ModeSummary> = {
  economico: { line: 'DeepSeek pelo OpenRouter; a busca roda aqui', quality: 'alta', speed: 'média', privacy: 'trechos vão ao OpenRouter', weak: null },
  nuvem: { line: 'Tudo no Gemini, do Google', quality: 'a melhor', speed: 'alta', privacy: 'trechos vão ao Google', weak: 'O mais caro' },
  misto: { line: 'Gemini pela metade do preço; a busca roda aqui', quality: 'alta', speed: 'média', privacy: 'trechos vão ao Google', weak: null },
  local: { line: 'Tudo na placa de vídeo deste computador', quality: 'baixa', speed: 'média', privacy: 'nada sai daqui', weak: 'Respostas mais fracas' },
}

const usd = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** "US$ 0,03 a 0,05 por mil mensagens", or "grátis". */
export function costShort(mode: EngineMode): string {
  const r = MEASURED[mode]
  if (r.readUsd.hi === 0) return 'grátis'
  const lo = usd.format(r.readUsd.lo + r.embedUsd)
  const hi = usd.format(r.readUsd.hi + r.embedUsd)
  return `US$ ${lo === hi ? lo : `${lo} a ${hi}`} por mil mensagens`
}

export const summaryOf = (mode: EngineMode): ModeSummary => SUMMARY[mode]
