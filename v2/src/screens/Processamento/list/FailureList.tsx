import { chatById } from '../../../fixtures/index.ts'
import { plural } from '../../../lib/format'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { kinds, type Work } from '../queue'
import './FailureList.css'

interface Props {
  failed: Work[]
  onRetry: (keys: string[]) => void
}

/** Failures stay failures: what broke, what it means for you, and a retry. */
export function FailureList({ failed, onRetry }: Props) {
  if (failed.length === 0) return null
  return (
    <section className="prc-fail" aria-labelledby="prc-fail-title">
      <div className="prc-fail__head">
        <h2 id="prc-fail-title">{plural(failed.length, 'tarefa falhou', 'tarefas falharam')}</h2>
        {failed.length > 1 && (
          <button type="button" className="btn" onClick={() => onRetry(failed.map((w) => w.key))}>
            <Glyph name="retry" size={16} />
            Tentar as {failed.length} de novo
          </button>
        )}
      </div>
      <ul className="prc-fail__list">
        {failed.map((w) => {
          const f = w.failure!
          const info = kinds[w.kind]
          return (
            <li key={w.key} className="prc-fail__item">
              <span className="prc-fail__icon" aria-hidden>
                <Glyph name="warn" size={18} />
              </span>
              <div className="prc-fail__text">
                <h3>
                  {info.label} de {chatById.get(w.chatId)!.name}
                  <span className="rk-num">
                    {' '}
                    · {f.count} de {plural(w.total, info.unit[0], info.unit[1])} {f.count === 1 ? 'falhou' : 'falharam'}
                  </span>
                </h3>
                <p>{f.reason}</p>
                <p className="prc-fail__effect">{f.effect}</p>
              </div>
              <button type="button" className="btn" onClick={() => onRetry([w.key])}>
                Tentar de novo
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
