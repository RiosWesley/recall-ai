import { Bead } from '../components/Bead/Bead'
import './CommandTrigger.css'

/**
 * The Ctrl+K entry: one bead that morphs (view-transition "command") into the
 * palette input and results surface. Label sits beside the bead, never on it.
 */
export function CommandTrigger({ hidden, onOpen }: { hidden: boolean; onOpen: () => void }) {
  return (
    <div className="cmdtrigger">
      <span className="cmdtrigger__bead" style={{ viewTransitionName: hidden ? 'none' : 'command', visibility: hidden ? 'hidden' : undefined }}>
        <Bead icon="search" size={30} label="Buscar ou perguntar (Ctrl+K)" onClick={onOpen} />
      </span>
      <button type="button" className="cmdtrigger__hint" onClick={onOpen} tabIndex={-1} aria-hidden>
        Buscar ou perguntar <kbd>Ctrl K</kbd>
      </button>
    </div>
  )
}
