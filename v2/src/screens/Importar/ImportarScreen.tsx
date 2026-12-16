import type { ReactNode } from 'react'
import { useHashRoute } from '../../router/useHashRoute'
import { plural } from '../../lib/format'
import { ScreenFrame } from '../Ajustes/kit/ScreenFrame'
import { parseStep, type Step } from './steps'
import { ExportGuide } from './start/ExportGuide'
import { StartStep } from './start/StartStep'
import { FirstRun } from './first-run/FirstRun'
import { StepTrail } from './flow/StepTrail'
import { DetectedStep } from './flow/DetectedStep'
import { WhoStep } from './flow/WhoStep'
import { PeopleStep } from './flow/PeopleStep'
import { SavingStep } from './flow/SavingStep'
import { DoneStep } from './flow/DoneStep'
import { ErrorStep } from './flow/ErrorStep'
import { detected, pastImports } from './scenario'

const stage: Record<Exclude<Step, 'primeira-vez'>, () => ReactNode> = {
  inicio: () => <StartStep />,
  detectado: () => <DetectedStep />,
  'quem-e-voce': () => <WhoStep />,
  pessoas: () => <PeopleStep />,
  guardando: () => <SavingStep />,
  concluido: () => <DoneStep />,
  erro: () => <ErrorStep />,
}

/** Importar. Route: #/importar?passo=<step>; see steps.ts for the flow. */
export function ImportarScreen() {
  const step = parseStep(useHashRoute().params.get('passo'))
  if (step === 'primeira-vez') return <FirstRun />

  const start = step === 'inicio'
  const label = start
    ? plural(pastImports.length, 'conversa importada', 'conversas importadas')
    : step === 'erro'
      ? '3 arquivos'
      : step === 'concluido'
        ? plural(detected.length, 'arquivo importado', 'arquivos importados')
        : `Importando ${plural(detected.length, 'arquivo', 'arquivos')}`
  return (
    <ScreenFrame
      label={label}
      title="Importar"
      aside={start ? <ExportGuide /> : step !== 'erro' && <StepTrail step={step} />}
      stageKey={step}
      stageLabel="Importação"
    >
      {stage[step]()}
    </ScreenFrame>
  )
}
