import type { EngineMode } from '../../../../shared/api.ts'
import { MODES } from '../../../../shared/engineModes.ts'
import { Segmented } from '../../screens/Ajustes/kit/Segmented'

/** Which mode the estimate is for; the one in use is marked. */
export function EstimateModes({ mode, current, onPick }: { mode: EngineMode | undefined; current: EngineMode | undefined; onPick: (m: EngineMode) => void }) {
  return (
    <Segmented
      legend="Estimar para o modo"
      hideLegend
      value={mode}
      options={MODES.map((m) => ({ value: m.mode, label: m.mode === current ? `${m.name} (em uso)` : m.name }))}
      onChange={onPick}
    />
  )
}
