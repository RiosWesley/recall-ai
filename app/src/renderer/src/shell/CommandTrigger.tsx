import { Icon } from '../components/Icon/Icon'
import './CommandTrigger.css'

/**
 * The Ctrl+K entry, shaped as the search field it leads to: clicking it (or the shortcut)
 * opens the palette, and the field morphs (view-transition "command") into the palette's input.
 */
export function CommandTrigger({ hidden, onOpen }: { hidden: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="cmdtrigger"
      aria-label="Buscar ou perguntar (Ctrl+K)"
      style={{ viewTransitionName: hidden ? 'none' : 'command', visibility: hidden ? 'hidden' : undefined }}
      onClick={onOpen}
    >
      <Icon name="search" size={16} />
      <span className="cmdtrigger__text">Buscar ou perguntar</span>
      <kbd>Ctrl K</kbd>
    </button>
  )
}
