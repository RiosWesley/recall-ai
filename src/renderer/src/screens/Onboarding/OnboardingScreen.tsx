import type { EngineMode, OnboardingStep, UiOnboarding } from '../../../../shared/api.ts'
import { MODES, type ModeInfo } from '../../../../shared/engineModes.ts'
import { useIpc } from '../../data/useIpc'
import { ScreenFrame } from '../Ajustes/kit/ScreenFrame'
import { useLocal } from '../Ajustes/ia/local/useLocal'
import { DownloadsStep } from './DownloadsStep'
import { KeyStep } from './KeyStep'
import { ModeStep } from './ModeStep'
import { OnboardingTrail } from './OnboardingTrail'
import { StartStep } from './StartStep'
import { WelcomeStep } from './WelcomeStep'
import { needByMode } from './pieces'
import { rankModes } from './recommend'
import { STEP_LABEL, stepsFor } from './steps'
import { useOnboarding } from './useOnboarding'
import './Onboarding.css'

const today = () => new Intl.DateTimeFormat('sv-SE').format(new Date())
const infoOf = (mode: string | null): ModeInfo | null => MODES.find((m) => m.mode === mode) ?? null

/**
 * The first run: what Recall is, how the AI runs (recommended from this computer), the key, the
 * downloads, and the first conversation. Every step saves where it is; skipping is always one click.
 */
export function OnboardingScreen({ initial, onExit }: { initial: UiOnboarding; onExit: (g: UiOnboarding) => void }) {
  const { state, go, choose, finish } = useOnboarding(initial, onExit)
  const engine = useIpc('engine:status', [], ['engine:changed']).data
  const machine = useIpc('onboarding:machine', []).data
  const overview = useIpc('app:overview', [], ['data:changed']).data
  const local = useLocal()

  const ranked = machine && local.status ? rankModes(MODES, machine, needByMode(local.status)) : null
  const info = infoOf(state.mode) ?? ranked?.[0].info ?? null
  const steps = stepsFor(info)
  const step: OnboardingStep = steps.includes(state.step) ? state.step : 'modo'
  const at = steps.indexOf(step)
  const next = () => go(steps[Math.min(at + 1, steps.length - 1)])
  const back = () => go(steps[Math.max(at - 1, 0)])

  let body
  if (step === 'boas-vindas') body = <WelcomeStep onNext={next} />
  else if (!engine || !info) body = <p className="ob-lead">Lendo o que este computador tem…</p>
  else if (step === 'modo')
    body = ranked ? (
      <ModeStep
        ranked={ranked}
        machine={machine!}
        engine={engine}
        chosen={info.mode}
        hasChats={(overview?.chats ?? 0) > 0}
        onChoose={(m: EngineMode) => choose(m)}
        onBack={back}
        onNext={next}
      />
    ) : (
      <p className="ob-lead">Lendo o que este computador tem…</p>
    )
  else if (step === 'chave' && info.needs.key) body = <KeyStep provider={info.needs.key} mode={info.mode} engine={engine} today={today()} onBack={back} onNext={next} />
  else if (step === 'downloads') body = <DownloadsStep mode={info.mode} modeName={info.name} local={local} onBack={back} onNext={next} />
  else body = <StartStep onBack={back} onFinish={(path) => void finish(path)} />

  return (
    <ScreenFrame
      label={`Passo ${at + 1} de ${steps.length}`}
      title="Boas-vindas"
      aside={<OnboardingTrail steps={steps} step={step} onStep={go} onSkip={() => void finish('/inicio')} />}
      stageKey={step}
      stageLabel={STEP_LABEL[step]}
    >
      {body}
    </ScreenFrame>
  )
}
