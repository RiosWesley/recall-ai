import { plural } from '../../../lib/format'
import { FileCard } from './FileCard'
import { ImportEstimate } from './ImportEstimate'
import { StepActions, StepHead } from './StepHead'
import { readable, type Item } from './model'
import './DetectedStep.css'

/** The files were read; nothing is stored until the user continues. */
export function DetectedStep({ items, onTarget, onNext, onBack }: { items: Item[]; onTarget: (path: string, t: Item['target']) => void; onNext: () => void; onBack: () => void }) {
  const loading = items.some((i) => !i.preview && !i.error)
  const ok = readable(items)
  return (
    <div>
      <StepHead title={loading ? 'Lendo os arquivos…' : ok.length ? `${plural(ok.length, 'arquivo lido', 'arquivos lidos')}` : 'Nenhum arquivo pôde ser lido'} />
      <div className="imp-detected">
        {items.map((f) => (
          <FileCard key={f.path} item={f} onTarget={(t) => onTarget(f.path, t)} />
        ))}
        {!loading && <ImportEstimate items={items} />}
      </div>
      <StepActions>
        <button type="button" className="btn btn--primary" disabled={loading || !ok.length} onClick={onNext}>
          Continuar
        </button>
        <button type="button" className="btn" onClick={onBack}>
          Escolher outros arquivos
        </button>
      </StepActions>
    </div>
  )
}
