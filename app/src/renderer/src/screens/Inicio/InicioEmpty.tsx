import type { CSSProperties } from 'react'
import { Orb } from '../../components/Orb/Orb'
import { Icon } from '../../components/Icon/Icon'
import { navigate } from '../../router/useHashRoute'
import './InicioEmpty.css'

// the same arrangement the memories will take, as clear glass waiting to be filled
const ghosts = [
  { x: 45, y: 50, d: 200 },
  { x: 75, y: 28, d: 148 },
  { x: 21, y: 26, d: 112 },
  { x: 75, y: 70, d: 96 },
  { x: 19, y: 72, d: 80 },
  { x: 52, y: 87, d: 64 },
]

const steps = ['No WhatsApp, abra a conversa e toque em Mais, depois em Exportar conversa', 'Escolha "Sem mídia" ou "Anexar mídia" e salve o arquivo no computador']

/** Fresh install: nothing to remember yet, one clear way forward. */
export function InicioEmpty() {
  return (
    <div className="iempty">
      <div className="iempty__glass" aria-hidden>
        {ghosts.map((g, i) => (
          <span key={i} style={{ left: `${g.x}%`, top: `${g.y}%`, '--d': `${(g.d / 560) * 100}cqw` } as CSSProperties}>
            <Orb size={g.d} intensity="clear" lens={false} style={{ '--s': 'var(--d)' } as CSSProperties} />
          </span>
        ))}
      </div>
      <div className="iempty__text">
        <h1 className="t-display">Traga suas conversas</h1>
        <ol className="iempty__steps">
          {steps.map((s, i) => (
            <li key={i}>
              <span className="iempty__n">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <div className="iempty__actions">
          <button type="button" className="btn btn--primary" onClick={() => navigate('/importar')}>
            Importar uma conversa
          </button>
          <p className="iempty__private">
            <Icon name="lock" size={14} /> As conversas ficam guardadas neste computador
          </p>
        </div>
      </div>
    </div>
  )
}
