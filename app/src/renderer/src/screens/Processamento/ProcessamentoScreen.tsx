import { plural } from '../../lib/format'
import { useIpc } from '../../data/useIpc'
import { ScreenFrame } from '../Ajustes/kit/ScreenFrame'
import { NowPanel } from './now/NowPanel'
import { CaughtUp } from './now/CaughtUp'
import { FailureList } from './list/FailureList'
import { ChatMatrix } from './list/ChatMatrix'
import { ProcessAside } from './aside/ProcessAside'
import { YieldTiles } from './yield/YieldTiles'
import './ProcessamentoScreen.css'

/** The persistent work queue: what runs now, what waits, what failed, per conversation. */
export function ProcessamentoScreen() {
  const { data: jobs = [], error } = useIpc('jobs:list', [], ['jobs:changed', 'data:changed'])
  const focus = jobs.find((j) => j.status === 'running') ?? jobs.find((j) => j.status === 'paused')
  const waiting = jobs.filter((j) => j.status === 'queued' && j !== focus)
  const failed = jobs.filter((j) => j.status === 'failed')
  const noKey = jobs.filter((j) => j.status === 'blocked').length

  const label = focus
    ? focus.status === 'paused'
      ? `Pausado · ${plural(waiting.length, 'tarefa', 'tarefas')} esperando`
      : `${plural(waiting.length + 1, 'tarefa', 'tarefas')} na fila`
    : failed.length === 0 && !noKey && jobs.length > 0 && 'Tudo em dia'

  return (
    <ScreenFrame label={label || undefined} title="Processamento" aside={<ProcessAside />} stageLabel="Fila de trabalho" wide>
      <div className="prc-stage">
        {error && <p role="alert">Não foi possível ler a fila: {error}</p>}
        {focus ? <NowPanel job={focus} next={waiting} /> : failed.length === 0 && <CaughtUp waitingForKey={noKey} />}
        <FailureList failed={failed} />
        <YieldTiles />
        <ChatMatrix jobs={jobs} />
      </div>
    </ScreenFrame>
  )
}
