import type { UiJob } from '../../../../shared/api.ts'
import { plural } from '../../lib/format'
import { useIpc } from '../../data/useIpc'
import { ScreenFrame } from '../Ajustes/kit/ScreenFrame'
import { NowPanel } from './now/NowPanel'
import { CaughtUp } from './now/CaughtUp'
import { FailureList } from './list/FailureList'
import { ChatMatrix } from './list/ChatMatrix'
import { ProcessAside } from './aside/ProcessAside'
import { YieldTiles } from './yield/YieldTiles'
import { MediaReader } from '../Ajustes/ia/local/MediaReader'
import { mediaReadHere } from '../Ajustes/ia/engineText'
import './ProcessamentoScreen.css'

/** The persistent work queue: what runs now, what waits, what failed, per conversation. */
export function ProcessamentoScreen() {
  const { data: jobs = [], error } = useIpc('jobs:list', [], ['jobs:changed', 'data:changed'])
  const focus = jobs.find((j) => j.status === 'running') ?? jobs.find((j) => j.status === 'paused')
  const waiting = jobs.filter((j) => j.status === 'queued' && j !== focus)
  const failed = jobs.filter((j) => j.status === 'failed')
  const engine = useIpc('engine:status', [], ['engine:changed']).data
  // media read on this computer waits for its optional pieces, not for the engine: said apart, below
  const mediaLeft = jobs.some((j) => j.kind === 'media' && j.status !== 'done')
  const readerOnly = (j: UiJob) => j.kind === 'media' && !!engine && !engine.missing
  const noKey = jobs.filter((j) => j.status === 'blocked' && !readerOnly(j)).length
  const mediaWaiting = jobs.some((j) => j.status === 'blocked' && readerOnly(j))

  const label = focus
    ? focus.status === 'paused'
      ? `Pausado · ${plural(waiting.length, 'tarefa', 'tarefas')} esperando`
      : `${plural(waiting.length + 1, 'tarefa', 'tarefas')} na fila`
    : failed.length === 0 && !noKey && !mediaWaiting && jobs.length > 0 && 'Tudo em dia'

  return (
    <ScreenFrame label={label || undefined} title="Processamento" aside={<ProcessAside />} stageLabel="Fila de trabalho" wide>
      <div className="prc-stage">
        {error && <p role="alert">Não foi possível ler a fila: {error}</p>}
        {focus ? <NowPanel job={focus} next={waiting} /> : failed.length === 0 && <CaughtUp waitingForKey={noKey} />}
        {engine && mediaReadHere(engine) && mediaLeft && <MediaReader mode={engine.mode} />}
        <FailureList failed={failed} />
        <YieldTiles />
        <ChatMatrix jobs={jobs} />
      </div>
    </ScreenFrame>
  )
}
