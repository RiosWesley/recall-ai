import type { OnboardingStep } from '../../../../shared/api.ts'
import { Glyph } from '../Ajustes/kit/Glyph'
import { STEP_LABEL } from './steps'
import '../Importar/flow/StepTrail.css'

interface Props {
  steps: OnboardingStep[]
  step: OnboardingStep
  onStep: (s: OnboardingStep) => void
  onSkip: () => void
}

/** Where you are in the first run, in the left column (the same thread as Importar's); done steps can be revisited. */
export function OnboardingTrail({ steps, step, onStep, onSkip }: Props) {
  const at = steps.indexOf(step)
  return (
    <nav className="imp-trail" aria-label="Etapas do começo">
      <ol>
        {steps.map((s, i) => {
          const state = i < at ? 'done' : i === at ? 'now' : 'next'
          return (
            <li key={s} className={`imp-trail__item is-${state}`}>
              <span className="imp-trail__mark" aria-hidden>
                {state === 'done' && <Glyph name="check" size={12} />}
              </span>
              {state === 'done' ? (
                <button type="button" onClick={() => onStep(s)}>
                  {STEP_LABEL[s]}
                </button>
              ) : (
                <span aria-current={state === 'now' ? 'step' : undefined}>{STEP_LABEL[s]}</span>
              )}
            </li>
          )
        })}
      </ol>
      <button type="button" className="rk-link imp-trail__cancel" onClick={onSkip}>
        Pular e ir para o início
      </button>
      <p className="ob-trail__hint">Dá para voltar aqui por Ajustes › Sobre.</p>
    </nav>
  )
}
