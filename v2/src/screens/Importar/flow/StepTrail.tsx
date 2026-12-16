import { useHashRoute } from '../../../router/useHashRoute'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { detected } from '../scenario'
import { goStep, trailFor, type Step } from '../steps'
import './StepTrail.css'

/** Where you are in the import, in the left column. Done steps can be revisited. */
export function StepTrail({ step }: { step: Step }) {
  const trail = trailFor(step, useHashRoute().params.has('primeira'))
  const at = trail.findIndex((s) => s.id === step)
  const finished = step === 'concluido'
  return (
    <nav className="imp-trail" aria-label="Etapas da importação">
      <ol>
        {trail.map((s, i) => {
          const state = i < at || finished ? 'done' : i === at ? 'now' : 'next'
          // once stored, going back to choices makes no sense
          const canGo = state === 'done' && i < trail.findIndex((t) => t.id === 'guardando') && at < trail.findIndex((t) => t.id === 'guardando')
          return (
            <li key={s.id} className={`imp-trail__item is-${state}`}>
              <span className="imp-trail__mark" aria-hidden>
                {state === 'done' && <Glyph name="check" size={12} />}
              </span>
              {canGo ? (
                <button type="button" onClick={() => goStep(s.id)}>
                  {s.label}
                </button>
              ) : (
                <span aria-current={state === 'now' ? 'step' : undefined}>{s.label}</span>
              )}
            </li>
          )
        })}
      </ol>
      <div className="imp-trail__files">
        {detected.map((f) => (
          <p key={f.fileName}>{f.fileName}</p>
        ))}
      </div>
      {!finished && step !== 'guardando' && (
        <button type="button" className="rk-link imp-trail__cancel" onClick={() => goStep('inicio')}>
          Cancelar importação
        </button>
      )}
    </nav>
  )
}
