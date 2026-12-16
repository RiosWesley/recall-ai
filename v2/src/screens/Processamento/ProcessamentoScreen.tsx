import { useState } from 'react'
import { navigate, useHashRoute } from '../../router/useHashRoute'
import { plural } from '../../lib/format'
import { ScreenFrame } from '../Ajustes/kit/ScreenFrame'
import { MachineLoad } from './aside/MachineLoad'
import { WhenToWork } from './aside/WhenToWork'
import { NowPanel } from './now/NowPanel'
import { CaughtUp } from './now/CaughtUp'
import { FailureList } from './list/FailureList'
import { ChatMatrix } from './list/ChatMatrix'
import { RebuildRow } from './rebuild/RebuildRow'
import { RebuildDialog } from './rebuild/RebuildDialog'
import { buildQueue, eta, KIND_ORDER, kinds, parseEstado, rebuildCost, type Kind } from './queue'
import './ProcessamentoScreen.css'

/**
 * The local work queue. Route: #/processamento?estado=rodando|pausado|falhas|em-dia
 * and &reconstruir=<kind> for the rebuild confirmation.
 */
export function ProcessamentoScreen() {
  const { params } = useHashRoute()
  const estado = parseEstado(params.get('estado'))
  const rebuildParam = params.get('reconstruir') as Kind | null
  const [retried, setRetried] = useState<string[]>([])
  const [rebuilding, setRebuilding] = useState<Kind>()

  const queue = buildQueue(estado, retried)
  const focus = queue.find((w) => w.status === 'rodando' || w.status === 'pausado')
  const waiting = queue.filter((w) => w.status === 'fila')
  const failed = queue.filter((w) => w.status === 'falhou')

  const url = (extra?: string) => `/processamento${estado !== 'rodando' || extra ? '?' : ''}${[estado !== 'rodando' && `estado=${estado}`, extra].filter(Boolean).join('&')}`
  // failures have their own heading in the stage; the eyebrow counts only the queue
  const label = focus
    ? focus.status === 'pausado'
      ? `Pausado · ${plural(waiting.length + 2, 'tarefa', 'tarefas')} esperando`
      : `${plural(waiting.length + 2, 'tarefa', 'tarefas')} na fila`
    : failed.length === 0 && 'Tudo em dia'

  return (
    <ScreenFrame
      label={label}
      title="Processamento"
      aside={
        <div className="prc-aside">
          <MachineLoad estado={estado} />
          <WhenToWork />
        </div>
      }
      stageLabel="Fila de trabalho"
    >
      <div className="prc-stage">
        {focus ? <NowPanel work={focus} next={waiting} /> : failed.length === 0 && <CaughtUp />}
        <FailureList failed={failed} onRetry={(keys) => setRetried((r) => [...r, ...keys])} />
        <ChatMatrix queue={queue} />
        <RebuildRow
          onOpen={() => navigate(url('reconstruir=significado'))}
          note={
            rebuilding
              ? `${kinds[rebuilding].label} entrou na fila, ${eta(rebuildCost(rebuilding).minutes)}. A versão atual vale até lá.`
              : undefined
          }
        />
      </div>
      {rebuildParam && KIND_ORDER.includes(rebuildParam) && (
        <RebuildDialog initial={rebuildParam} onClose={() => navigate(url())} onConfirm={setRebuilding} />
      )}
    </ScreenFrame>
  )
}
