import type { OnboardingStep } from '../../../../shared/api.ts'
import type { ModeInfo } from '../../../../shared/engineModes.ts'

export const STEP_LABEL: Record<OnboardingStep, string> = {
  'boas-vindas': 'O que é o Recall',
  modo: 'Como a IA roda',
  chave: 'Chave de acesso',
  downloads: 'Downloads',
  comecar: 'Primeira conversa',
}

/** The steps for the chosen mode: the key and the downloads only when the mode needs them. */
export function stepsFor(info: ModeInfo | null): OnboardingStep[] {
  const steps: OnboardingStep[] = ['boas-vindas', 'modo']
  if (!info || info.needs.key) steps.push('chave')
  if (!info || info.needs.downloads !== 'nada') steps.push('downloads')
  steps.push('comecar')
  return steps
}

/** What leaves this computer in a mode, in one line. */
export function privacyLine(info: ModeInfo): string {
  const here = info.needs.downloads === 'busca' ? '; a busca por significado roda aqui' : ''
  if (info.needs.key === 'openrouter') return `Trechos das conversas vão ao OpenRouter, para um provedor que não guarda os dados${here}.`
  if (info.needs.key === 'gemini') return `Trechos das conversas, áudios e fotos vão ao Google (Gemini)${here}.`
  return 'Nada sai deste computador.'
}
