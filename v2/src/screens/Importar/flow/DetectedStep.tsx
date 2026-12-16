import { detected } from '../scenario'
import { useHashRoute } from '../../../router/useHashRoute'
import { goStep } from '../steps'
import { FileCard } from './FileCard'
import { StepActions, StepHead } from './StepHead'
import './DetectedStep.css'

/** b. Both files were read; nothing is stored until the user continues. */
export function DetectedStep() {
  const first = useHashRoute().params.has('primeira')
  return (
    <div>
      <StepHead title="Os dois arquivos foram lidos" />
      <div className="imp-detected">
        {detected.map((f) => (
          <FileCard key={f.fileName} file={f} />
        ))}
      </div>
      <StepActions>
        <button type="button" className="btn btn--primary" onClick={() => goStep(first ? 'quem-e-voce' : 'pessoas')}>
          Continuar
        </button>
        <button type="button" className="btn" onClick={() => goStep('inicio')}>
          Escolher outros arquivos
        </button>
      </StepActions>
    </div>
  )
}
