import { chatById } from '../../../fixtures/index.ts'
import { circleFamily } from '../../../components/Orb/families'
import { navigate } from '../../../router/useHashRoute'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { LiquidOrb } from '../LiquidOrb'
import { eta, kinds, minutesLeft, type Work } from '../queue'
import { NextUp } from './NextUp'
import './NowPanel.css'

interface Props {
  work: Work
  next: Work[]
}

/** The focal point: the one job in focus as a filling bead, its numbers beside it. */
export function NowPanel({ work, next }: Props) {
  const chat = chatById.get(work.chatId)!
  const info = kinds[work.kind]
  const paused = work.status === 'pausado'
  const pct = Math.round((work.done / work.total) * 100)
  return (
    <section className={`prc-now ${paused ? 'is-paused' : ''}`} aria-labelledby="prc-now-title">
      <div className="prc-now__main">
        <div className="prc-now__orb">
          <LiquidOrb size={152} level={work.done / work.total} family={circleFamily[chat.circle]} running={!paused} tracking />
        </div>
        <div className="prc-now__text">
          <p className="t-label">
            {paused ? `Pausado às 08:52 · ${info.label}` : info.label}
          </p>
          <h2 id="prc-now-title" className="prc-now__chat">
            {chat.name}
          </h2>
          <p className="prc-now__count rk-num">
            <strong>{Math.floor(work.done)}</strong> de {work.total} {info.unit[1]}
          </p>
          <p className="prc-now__meta rk-num">
            {pct}%{paused ? '' : ` · ${eta(minutesLeft(work))}`}
          </p>
          <div className="prc-now__actions">
            {paused ? (
              <button type="button" className="btn btn--primary" onClick={() => navigate('/processamento')}>
                <Glyph name="play" size={16} />
                Retomar
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => navigate('/processamento?estado=pausado')}>
                <Glyph name="pause" size={16} />
                Pausar tudo
              </button>
            )}
          </div>
        </div>
      </div>
      <NextUp items={next} paused={paused} nowMinutes={minutesLeft(work)} />
    </section>
  )
}
