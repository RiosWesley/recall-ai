import type { CSSProperties } from 'react'
import { data } from '../fixtures/index.ts'
import { Orb } from '../components/Orb/Orb'
import { navigate, useHashRoute } from '../router/useHashRoute'
import './ProcessingIndicator.css'

/** Small persistent state of local processing: a glass bead filling like a liquid level. */
export function ProcessingIndicator() {
  // mock: screens fake their state through the URL, so the indicator follows the same params
  const { segments, params } = useHashRoute()
  const estado = params.get('estado')
  const empty = estado === 'vazio' || params.get('passo') === 'primeira-vez' || params.has('primeira')
  const idle = empty || estado === 'em-dia'
  const paused = estado === 'pausado' && segments[0] === 'processamento'
  const running = idle ? undefined : data.jobs.find((j) => j.status === 'em-andamento')
  const queued = idle ? 0 : data.jobs.filter((j) => j.status === 'na-fila').length
  const pct = running ? Math.round(running.progress * 100) : empty ? 0 : 100
  const label = empty ? 'Nada para indexar' : 'Tudo indexado'
  return (
    <button type="button" className="proc" onClick={() => navigate('/processamento')} title={queued ? `${queued} tarefas na fila depois desta` : undefined}>
      <Orb size={22} intensity="clear" glow="var(--fam-fjord-2)">
        <span className="proc__level" style={{ '--level': `${pct}%` } as CSSProperties} />
      </Orb>
      <span className="proc__text" aria-live="polite">
        <span className="proc__label">{running ? (paused ? `Em pausa: ${running.label}` : running.label) : label}</span>
        {running && <span className="proc__pct">{pct}%</span>}
      </span>
    </button>
  )
}
