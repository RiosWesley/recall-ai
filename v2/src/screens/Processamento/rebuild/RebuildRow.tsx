import { Glyph } from '../../Ajustes/kit/Glyph'
import './RebuildRow.css'

/** Quiet entry point for the rebuild dialog, at the end of the queue. */
export function RebuildRow({ onOpen, note }: { onOpen: () => void; note?: string }) {
  return (
    <section className="prc-rebuild-row" aria-labelledby="prc-rebuild-title">
      <div>
        <h2 id="prc-rebuild-title">Reconstruir um índice</h2>
        {note && <p>{note}</p>}
      </div>
      <button type="button" className="btn" onClick={onOpen}>
        <Glyph name="retry" size={16} />
        Escolher índice
      </button>
    </section>
  )
}
