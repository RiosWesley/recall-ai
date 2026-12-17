import { navigate } from '../../../router/useHashRoute'
import { plural } from '../../../lib/format'
import { Glyph } from '../../Ajustes/kit/Glyph'
import { LiquidOrb } from '../../../components/Orb/LiquidOrb'
import { StepActions, StepHead } from './StepHead'
import { readable, type Item } from './model'
import './SavingStep.css'

/** Stored and searchable first; the slow enrichment is handed to the queue. */
export function SavingStep({ items, onDone }: { items: Item[]; onDone: () => void }) {
  const files = readable(items)
  const finished = files.filter((f) => f.report || f.saveError).length
  const done = finished === files.length
  return (
    <div>
      <StepHead title={done ? 'Guardado, já dá para buscar por palavras' : 'Guardando no seu computador'} />
      <div className="imp-saving">
        <div className="imp-saving__orb">
          <LiquidOrb size={220} level={files.length ? finished / files.length : 1} family="fjord" running={!done} />
          <p className="imp-saving__count rk-num" aria-live="polite">
            <strong>{finished}</strong> de {plural(files.length, 'arquivo', 'arquivos')}
          </p>
        </div>
        <ol className="imp-phases">
          {files.map((f) => {
            const state = f.report || f.saveError ? 'feito' : 'agora'
            return (
              <li key={f.path} className={`imp-phase is-${state}`}>
                <span className="imp-phase__mark" aria-hidden>
                  {f.report && <Glyph name="check" size={12} />}
                  {f.saveError && <Glyph name="warn" size={12} />}
                </span>
                <span>
                  <strong>{f.report?.chatName ?? f.preview!.chatName}</strong>
                  <span className="imp-phase__body rk-num">
                    {f.saveError ?? (f.report ? `${plural(f.report.added, 'mensagem nova', 'mensagens novas')}, ${f.report.alreadyPresent} já existiam` : 'Guardando…')}
                  </span>
                </span>
              </li>
            )
          })}
          <li className={`imp-phase is-${done ? 'agora' : 'depois'}`}>
            <span className="imp-phase__mark" aria-hidden />
            <span>
              <strong>Significado, resumos, fatos e acontecimentos</strong>
              {done && <span className="imp-phase__body">Na fila de processamento</span>}
            </span>
          </li>
        </ol>
      </div>
      <StepActions>
        <button type="button" className="btn btn--primary" disabled={!done} onClick={onDone}>
          Ver o que foi importado
        </button>
        <button type="button" className="btn" onClick={() => navigate('/processamento')}>
          Ver em Processamento
        </button>
      </StepActions>
    </div>
  )
}
