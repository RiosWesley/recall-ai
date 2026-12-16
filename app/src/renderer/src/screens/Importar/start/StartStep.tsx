import { DropZone } from './DropZone'
import { ImportHistory } from './ImportHistory'
import './StartStep.css'

/** Drop zone first, the history of what is already here under it. */
export function StartStep({ onFiles, onPick }: { onFiles: (files: { path: string; name: string }[]) => void; onPick: () => void }) {
  return (
    <div className="imp-start">
      <DropZone onFiles={onFiles} onPick={onPick} />
      <ImportHistory />
    </div>
  )
}
