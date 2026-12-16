import { goStep } from '../steps'
import { DropZone } from './DropZone'
import { ImportHistory } from './ImportHistory'
import './StartStep.css'

/** a. Drop zone first, the history of what is already here under it. */
export function StartStep() {
  return (
    <div className="imp-start">
      {/* mock: any file goes to the detected walkthrough; a .pdf shows the error state */}
      <DropZone onFiles={(names) => goStep(names.some((n) => !/\.(txt|zip)$/i.test(n)) ? 'erro' : 'detectado')} />
      <ImportHistory />
    </div>
  )
}
