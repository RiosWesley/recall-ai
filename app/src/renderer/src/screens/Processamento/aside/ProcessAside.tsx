import { EngineState } from './EngineState'
import { LastImport } from './LastImport'
import { StepsLegend } from './StepsLegend'
import './ProcessAside.css'

/** Left column under the title: what the work runs on, what came in last, and what each step makes. */
export function ProcessAside() {
  return (
    <div className="prc-side">
      <EngineState />
      <LastImport />
      <StepsLegend />
    </div>
  )
}

