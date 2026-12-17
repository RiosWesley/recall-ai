// Where the first-run flow is, saved in the database so it resumes if the app closes midway.
import type { Db } from '../db/open.ts'

export const ONBOARDING_SETTING = 'onboarding'

export const ONBOARDING_STEPS = ['boas-vindas', 'modo', 'chave', 'downloads', 'comecar'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export interface OnboardingState {
  /** pendente: shown until finished or skipped; feito: never again unless reopened from Ajustes */
  status: 'pendente' | 'feito'
  step: OnboardingStep
  /** the mode chosen in the flow, as the mode id; null before the choice */
  mode: string | null
}

export const freshOnboarding = (): OnboardingState => ({ status: 'pendente', step: 'boas-vindas', mode: null })

export function readOnboarding(db: Db): OnboardingState | null {
  const raw = db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(ONBOARDING_SETTING) as string | undefined
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<OnboardingState>
    return {
      status: v.status === 'feito' ? 'feito' : 'pendente',
      step: ONBOARDING_STEPS.includes(v.step as OnboardingStep) ? (v.step as OnboardingStep) : 'boas-vindas',
      mode: typeof v.mode === 'string' ? v.mode : null,
    }
  } catch {
    return null
  }
}

export function saveOnboarding(db: Db, patch: Partial<OnboardingState>): OnboardingState {
  const next = { ...(readOnboarding(db) ?? freshOnboarding()), ...patch }
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(ONBOARDING_SETTING, JSON.stringify(next))
  return next
}

/**
 * The flow shows on a first run: no conversations and no engine set up yet, or after a wipe or a
 * reopen from Ajustes (saved as pending). Someone who already uses the app never sees it on its own.
 */
export function shouldShowOnboarding(state: OnboardingState | null, has: { chats: boolean; engineConfigured: boolean }): boolean {
  if (state) return state.status === 'pendente'
  return !has.chats && !has.engineConfigured
}
