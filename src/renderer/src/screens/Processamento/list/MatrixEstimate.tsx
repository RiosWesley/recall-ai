import type { EngineMode } from '../../../../../shared/api.ts'
import { modeInfo } from '../../../../../shared/engineModes.ts'
import type { Estimate } from '../../../../../shared/estimate.ts'
import { EstimateModes } from '../../../components/Estimate/EstimateModes'
import { EstimateNote } from '../../../components/Estimate/EstimateNote'
import { minutesRange, usdRange } from '../../../lib/estimateText'

interface Props {
  total: Estimate
  mode: EngineMode
  current: EngineMode | undefined
  onPick: (m: EngineMode) => void
}

/** Over the table: what finishing every chat should cost and take, for the mode in use or another. */
export function MatrixEstimate({ total, mode, current, onPick }: Props) {
  return (
    <div className="prc-matrix__est">
      <div className="prc-matrix__est-row">
        <p className="rk-num">
          Para terminar: <strong>{usdRange(total.usd)}</strong>, {minutesRange(total.minutes)} no modo {modeInfo(mode).name}
          {mode !== current && ', se você trocar para ele'}.
        </p>
        <EstimateModes mode={mode} current={current} onPick={onPick} />
      </div>
      <EstimateNote e={total} mode={mode} />
    </div>
  )
}
