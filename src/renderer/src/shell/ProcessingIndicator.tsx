import type { CSSProperties } from 'react'
import { Orb } from '../components/Orb/Orb'
import { navigate } from '../router/useHashRoute'
import { useIpc } from '../data/useIpc'
import { jobLabel } from '../screens/Processamento/queue'
import { useBatchProgress } from './useBatchProgress'
import { waitingLabel } from '../screens/Ajustes/ia/engineText'
import './ProcessingIndicator.css'

/** Small persistent state of the work queue: a glass bead filling like a liquid level. */
export function ProcessingIndicator() {
  const jobs = useIpc('jobs:list', [], ['jobs:changed', 'data:changed']).data ?? []
  const running = jobs.find((j) => j.status === 'running')
  const queued = jobs.filter((j) => j.status === 'queued').length
  const waiting = jobs.filter((j) => j.status === 'blocked').length
  const failed = jobs.filter((j) => j.status === 'failed').length
  const engine = useIpc('engine:status', [], ['engine:changed']).data
  const batch = useBatchProgress(jobs)
  const pct = running ? batch.pct : jobs.length && !queued ? 100 : 0
  const label = running
    ? jobLabel(running)
    : !jobs.length
      ? 'Nada para processar'
      : failed
        ? `${failed} com falha`
        : waiting
          ? waitingLabel(engine)
          : queued
            ? `${queued} na fila`
            : 'Tudo processado'
  return (
    <button type="button" className="proc" onClick={() => navigate('/processamento')} title={queued ? `${queued} tarefas na fila` : undefined}>
      <Orb size={22} intensity="clear" glow="var(--fam-fjord-2)">
        <span className="proc__level" style={{ '--level': `${pct}%` } as CSSProperties} />
      </Orb>
      <span className="proc__text" aria-live="polite">
        <span className="proc__label">{label}</span>
        {running && <span className="proc__step">{batch.step} de {batch.total}</span>}
        {running && <span className="proc__pct">{pct}%</span>}
      </span>
    </button>
  )
}
