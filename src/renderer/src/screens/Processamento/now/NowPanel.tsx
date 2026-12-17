import type { CSSProperties } from 'react'
import type { UiJob } from '../../../../../shared/api.ts'
import { chatById } from '../../../data/directory'
import { recall } from '../../../data/bridge'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { LiquidOrb } from '../../../components/Orb/LiquidOrb'
import { kinds } from '../queue'
import { RunsWhere } from './RunsWhere'
import { NextUp } from './NextUp'
import './NowPanel.css'

/** The focal point: the job in focus as a large glass filling with its chat's liquid, its numbers beside it. */
export function NowPanel({ job, next }: { job: UiJob; next: UiJob[] }) {
  const chat = job.chatId ? chatById.get(job.chatId) : undefined
  const info = kinds[job.kind]
  const paused = job.status === 'paused'
  const pct = Math.round(job.progress * 100)
  return (
    <section className={`prc-now ${paused ? 'is-paused' : ''}`} aria-labelledby="prc-now-title">
      <div className="prc-now__main">
        <div className="prc-now__orb">
          <LiquidOrb size={320} style={{ '--s': 'clamp(200px, 22vw, 320px)' } as CSSProperties} level={job.progress} family={chat?.family ?? 'fjord'} running={!paused} tracking />
        </div>
        <div className="prc-now__text">
          <p className="t-label">{paused ? `Pausado · ${info.label}` : info.label}</p>
          <h2 id="prc-now-title" className="prc-now__chat">
            {job.chatName || 'Todas as conversas'}
          </h2>
          {job.total > 0 && (
            <p className="prc-now__count rk-num">
              <strong>{job.done}</strong> de {job.total}
            </p>
          )}
          <p className="prc-now__meta rk-num">{pct}%</p>
          <RunsWhere kind={job.kind} />
          <div className="prc-now__actions">
            {paused ? (
              <button type="button" className="btn btn--primary" onClick={() => void recall.invoke('jobs:act', 'todos', 'retomar')}>
                <Glyph name="play" size={16} />
                Retomar tudo
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => void recall.invoke('jobs:act', 'todos', 'pausar')}>
                <Glyph name="pause" size={16} />
                Pausar tudo
              </button>
            )}
          </div>
        </div>
      </div>
      <NextUp items={next} />
    </section>
  )
}
