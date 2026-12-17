import { useCallback, useEffect, useState } from 'react'
import type { OnboardingStep, UiOnboarding } from '../../../../shared/api.ts'
import { recall } from '../../data/bridge'
import { navigate } from '../../router/useHashRoute'

/**
 * Whether the first-run flow covers the app, read once when the app opens. Reopening it from Ajustes
 * goes through #/boas-vindas, which shows it whatever the saved state says.
 */
export function useOnboardingGate() {
  const [gate, setGate] = useState<UiOnboarding | null>(null)
  useEffect(() => {
    let live = true
    recall.invoke('onboarding:get').then(
      (g) => live && setGate(g),
      () => live && setGate({ status: 'feito', step: 'boas-vindas', mode: null, show: false }),
    )
    return () => {
      live = false
    }
  }, [])
  return [gate, setGate] as const
}

/** The flow's place, saved on every move so it resumes where it stopped if the app closes. */
export function useOnboarding(initial: UiOnboarding, onExit: (g: UiOnboarding) => void) {
  const [state, setState] = useState(initial)

  const save = useCallback((patch: Partial<Pick<UiOnboarding, 'step' | 'mode'>>) => {
    setState((s) => ({ ...s, ...patch }))
    void recall.invoke('onboarding:save', patch)
  }, [])

  const go = useCallback((step: OnboardingStep) => save({ step }), [save])
  const choose = useCallback((mode: string) => save({ mode }), [save])

  /** Done or skipped: never shown again on its own; `path` is where the person goes next. */
  const finish = useCallback(
    async (path: string) => {
      const g = await recall.invoke('onboarding:save', { status: 'feito', step: 'boas-vindas' })
      onExit(g)
      navigate(path)
    },
    [onExit],
  )

  return { state, go, choose, finish }
}
