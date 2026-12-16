import { Glyph } from '../../Ajustes/kit/Glyph'
import { TRAIL, type Item, type Step } from './model'
import './StepTrail.css'

/** Where you are in the import, in the left column. Choices can be revisited until saving starts. */
export function StepTrail({ step, items, onStep, onCancel }: { step: Step; items: Item[]; onStep: (s: Step) => void; onCancel: () => void }) {
  const at = TRAIL.findIndex((s) => s.id === step)
  const saving = TRAIL.findIndex((s) => s.id === 'guardando')
  const finished = step === 'concluido'
  return (
    <nav className="imp-trail" aria-label="Etapas da importação">
      <ol>
        {TRAIL.map((s, i) => {
          const state = i < at || finished ? 'done' : i === at ? 'now' : 'next'
          const canGo = state === 'done' && i < saving && at < saving
          return (
            <li key={s.id} className={`imp-trail__item is-${state}`}>
              <span className="imp-trail__mark" aria-hidden>
                {state === 'done' && <Glyph name="check" size={12} />}
              </span>
              {canGo ? (
                <button type="button" onClick={() => onStep(s.id)}>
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
        {items.map((f) => (
          <p key={f.path}>{f.name}</p>
        ))}
      </div>
      {at < saving && (
        <button type="button" className="rk-link imp-trail__cancel" onClick={onCancel}>
          Cancelar importação
        </button>
      )}
    </nav>
  )
}
