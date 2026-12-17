import type { UiJob } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { plural } from '../../../lib/format'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { kinds } from '../queue'
import './FailureList.css'

const retry = (ids: number[]) => ids.forEach((id) => void recall.invoke('jobs:act', id, 'tentar'))

/** Failures stay failures: what broke and a retry. Work already saved is kept. */
export function FailureList({ failed }: { failed: UiJob[] }) {
  if (failed.length === 0) return null
  return (
    <section className="prc-fail" aria-labelledby="prc-fail-title">
      <div className="prc-fail__head">
        <h2 id="prc-fail-title">{plural(failed.length, 'tarefa falhou', 'tarefas falharam')}</h2>
        {failed.length > 1 && (
          <button type="button" className="btn" onClick={() => retry(failed.map((j) => j.id))}>
            <Glyph name="retry" size={16} />
            Tentar as {failed.length} de novo
          </button>
        )}
      </div>
      <ul className="prc-fail__list">
        {failed.map((j) => (
          <li key={j.id} className="prc-fail__item">
            <span className="prc-fail__icon" aria-hidden>
              <Glyph name="warn" size={18} />
            </span>
            <div className="prc-fail__text">
              <h3>
                {kinds[j.kind].label}
                {j.chatName && ` de ${j.chatName}`}
                {j.total > 0 && <span className="rk-num"> · {j.done} de {j.total} prontos</span>}
              </h3>
              <p>{j.error}</p>
              <p className="prc-fail__effect">O que já foi feito está guardado; tentar de novo continua de onde parou.</p>
            </div>
            <button type="button" className="btn" onClick={() => retry([j.id])}>
              Tentar de novo
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
