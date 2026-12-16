import type { CSSProperties } from 'react'
import { machine, type Estado } from '../queue'
import './MachineLoad.css'

/** Plain readings of what the work costs right now. */
export function MachineLoad({ estado }: { estado: Estado }) {
  const m = machine(estado)
  return (
    <section className="prc-load" aria-labelledby="prc-load-title">
      <h2 id="prc-load-title" className="t-label">
        Este computador
      </h2>
      <dl className="prc-load__rows">
        {m.rows.map((r) => (
          <div key={r.label} className="prc-load__row">
            <dt>{r.label}</dt>
            <dd className="rk-num">{Math.round(r.value * 100)}%</dd>
            <span className="prc-load__bar" style={{ '--v': r.value } as CSSProperties} aria-hidden />
            <span className="prc-load__detail rk-num">{r.detail}</span>
          </div>
        ))}
      </dl>
    </section>
  )
}
