import { Orb } from '../components/Orb/Orb'
import { Icon, type IconName } from '../components/Icon/Icon'
import { ProcessingIndicator } from './ProcessingIndicator'
import { CommandTrigger } from './CommandTrigger'
import './TitleBar.css'

import { recall } from '../data/bridge'

const controls: { icon: IconName; label: string; run: () => void; danger?: boolean }[] = [
  { icon: 'winMin', label: 'Minimizar', run: () => void recall.invoke('window:act', 'minimize') },
  { icon: 'winMax', label: 'Maximizar', run: () => void recall.invoke('window:act', 'maximize') },
  { icon: 'winClose', label: 'Fechar', run: () => void recall.invoke('window:act', 'close'), danger: true },
]

/** Frameless window chrome: drag region, wordmark, Ctrl+K bead, processing state, window controls. */
export function TitleBar({ paletteOpen, onOpenPalette }: { paletteOpen: boolean; onOpenPalette: () => void }) {
  return (
    <header className="titlebar">
      <div className="titlebar__brand">
        <Orb size={20} highlight={0.9} glow="var(--fam-champagne-2)">
          <span className="titlebar__mark" />
        </Orb>
        <span>Recall</span>
      </div>
      <CommandTrigger hidden={paletteOpen} onOpen={onOpenPalette} />
      <div className="titlebar__end">
        <ProcessingIndicator />
        <div className="titlebar__controls">
          {controls.map((c) => (
            <button key={c.icon} type="button" aria-label={c.label} title={c.label} onClick={c.run} className={c.danger ? 'is-danger' : ''}>
              <Icon name={c.icon} size={16} />
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}
