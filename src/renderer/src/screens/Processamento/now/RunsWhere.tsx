import type { JobKind } from '../../../../../shared/api.ts'
import { useIpc } from '../../../data/useIpc'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { JOB_WORK, whereText } from '../../Ajustes/ia/engineText'

/** Where the job in focus runs now: on this computer or in the cloud, and with which model. */
export function RunsWhere({ kind }: { kind: JobKind }) {
  const engine = useIpc('engine:status', [], ['engine:changed']).data
  const work = JOB_WORK[kind]
  const route = work && engine?.routes.find((r) => r.work === work)
  // the word index needs no AI: it always runs here
  const local = !work || route?.where === 'local'
  if (work && !route) return null
  return (
    <p className="prc-now__where">
      <Glyph name={local ? 'chip' : 'cloud'} size={16} />
      {route ? `Rodando ${whereText(route)}, com ${route.label}` : 'Rodando neste computador, sem IA'}
    </p>
  )
}
