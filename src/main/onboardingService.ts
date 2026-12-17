// The first-run flow over IPC: whether it shows, where it stopped, and what this computer has.
import type { Db } from '../core/db/open.ts'
import { readOnboarding, saveOnboarding, shouldShowOnboarding, type OnboardingState } from '../core/onboarding/state.ts'
import type { Api, UiOnboarding } from '../shared/api.ts'
import { machine } from './machine.ts'

export type OnboardingChannels = 'onboarding:get' | 'onboarding:save' | 'onboarding:machine'
type Handlers = { [C in OnboardingChannels]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> | Promise<ReturnType<Api[C]>> }

export function createOnboardingHandlers(d: { db: Db; engineConfigured(): boolean }): Handlers {
  const view = (state: OnboardingState | null): UiOnboarding => {
    const chats = (d.db.prepare('SELECT EXISTS (SELECT 1 FROM chats)').pluck().get() as number) === 1
    const s = state ?? { status: 'pendente' as const, step: 'boas-vindas' as const, mode: null }
    return { ...s, show: shouldShowOnboarding(state, { chats, engineConfigured: d.engineConfigured() }) }
  }
  return {
    'onboarding:get': () => view(readOnboarding(d.db)),
    'onboarding:save': (patch) => view(saveOnboarding(d.db, patch)),
    'onboarding:machine': () => machine(),
  }
}
