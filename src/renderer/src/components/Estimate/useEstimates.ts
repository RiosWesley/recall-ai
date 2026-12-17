import { useCallback, useState } from 'react'
import type { EngineMode } from '../../../../shared/api.ts'
import { estimate, type Estimate, type WorkLeft } from '../../../../shared/estimate.ts'
import { useIpc } from '../../data/useIpc'
import { localDay } from '../../screens/Ajustes/ia/usage/format'

/**
 * The rates to estimate with and the mode to show: the one in use until the person picks another to
 * compare. `of(work)` is null until the rates have loaded.
 */
export function useEstimates() {
  // not on every job tick: the rates come from the usage records, and change slowly
  const basis = useIpc('engine:estimateBasis', [], ['engine:changed', 'data:changed']).data
  const current = useIpc('engine:status', [], ['engine:changed']).data?.mode
  const [picked, setPicked] = useState<EngineMode | null>(null)
  const mode = picked ?? current
  const of = useCallback(
    (work: WorkLeft, m: EngineMode | undefined = mode): Estimate | null => (basis && m ? estimate(m, work, basis.rates[m], basis.media, localDay(new Date())) : null),
    [basis, mode],
  )
  return { basis, current, mode, pick: setPicked, of }
}
