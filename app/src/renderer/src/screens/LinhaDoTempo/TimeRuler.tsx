import type { CSSProperties } from 'react'
import { PAD, type Axis } from './model'
import './TimeRuler.css'

const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Measured months along the bottom, year rules through the whole stage, and today. */
export function TimeRuler({ axis }: { axis: Axis }) {
  const { months: MONTHS, startYear: START_YEAR, nowX: NOW_X, monthW: MONTH_W } = axis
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
      {NOW_X !== null && (
        <span className="ruler__now" style={{ '--x': `${NOW_X}px` } as CSSProperties}>
          <span>hoje</span>
        </span>
      )}
    </div>
  )
}
