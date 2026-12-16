import type { CSSProperties } from 'react'
import { MONTH_W, MONTHS, NOW_X, PAD, START_YEAR } from './model'
import './TimeRuler.css'

const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Measured months along the bottom, year rules through the whole stage, and today. */
export function TimeRuler() {
  return (
    <div className="ruler" aria-hidden>
      {Array.from({ length: MONTHS }, (_, i) => {
        const year = START_YEAR + Math.floor(i / 12)
        const isYear = i % 12 === 0
        return (
          <span key={i} className={`ruler__month ${isYear ? 'is-year' : ''}`} style={{ '--x': `${PAD + i * MONTH_W}px` } as CSSProperties}>
            {isYear ? <strong>{year}</strong> : monthNames[i % 12]}
          </span>
        )
      })}
      <span className="ruler__now" style={{ '--x': `${NOW_X}px` } as CSSProperties}>
        <span>hoje</span>
      </span>
    </div>
  )
}
