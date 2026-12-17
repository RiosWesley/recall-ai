import type { EngineMode } from '../../../../../shared/api.ts'
import type { Estimate } from '../../../../../shared/estimate.ts'
import { EstimateModes } from '../../../components/Estimate/EstimateModes'
import { EstimateNote } from '../../../components/Estimate/EstimateNote'
import { estimateLine } from '../../../lib/estimateText'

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
          Para terminar, estimativa: <strong>{estimateLine(total)}</strong>
        </p>
        <EstimateModes mode={mode} current={current} onPick={onPick} />
      </div>
      <EstimateNote e={total} mode={mode} />
    </div>
  )
}
