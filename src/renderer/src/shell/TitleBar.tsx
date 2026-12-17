import { Orb } from '../components/Orb/Orb'
import { Icon, type IconName } from '../components/Icon/Icon'
import { ProcessingIndicator } from './ProcessingIndicator'
import { useRef } from 'react'
import { TopSearch } from './search/TopSearch'
import { useDirectTyping } from './search/useDirectTyping'
import './TitleBar.css'

import { recall } from '../data/bridge'

const controls: { icon: IconName; label: string; run: () => void; danger?: boolean }[] = [
  { icon: 'winMin', label: 'Minimizar', run: () => void recall.invoke('window:act', 'minimize') },
  { icon: 'winMax', label: 'Maximizar', run: () => void recall.invoke('window:act', 'maximize') },
  { icon: 'winClose', label: 'Fechar', run: () => void recall.invoke('window:act', 'close'), danger: true },
]

/**
 * Frameless window chrome: drag region, wordmark, the search, processing state, window controls.
 * Buscar has its own large field, so the title bar leaves the middle empty there.
 */
export function TitleBar({ search }: { search: boolean }) {
  const field = useRef<HTMLInputElement>(null)
  // typing anywhere lands in the search, also on Buscar, whose own field takes it there
  useDirectTyping(field)
  return (
    <header className="titlebar">
      <div className="titlebar__brand">
        <Orb size={20} highlight={0.9} glow="var(--fam-champagne-2)">
          <span className="titlebar__mark" />
        </Orb>
        <span>Recall</span>
      </div>
      {search ? <TopSearch ref={field} /> : <span />}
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
