import { useRef } from 'react'
import { data } from '../../../fixtures/index.ts'
import { Orb } from '../../../components/Orb/Orb'
import { Glyph, type GlyphName } from '../../Ajustes/kit/Glyph'
import { MODELS_GB } from '../scenario'
import { goStep } from '../steps'
import './FirstRun.css'

const gb = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** App with no conversations yet: what is needed, and the one-time model download with real sizes and paths. */
export function FirstRun() {
  const input = useRef<HTMLInputElement>(null)
  const { storagePath } = data.settings.privacy
  const { diskFreeGb } = data.settings.hardware
  const points: { icon: GlyphName; title: string; body: string }[] = [
    { icon: 'phone', title: 'Exporte uma conversa do WhatsApp', body: 'No celular: Mais › Exportar conversa › Sem mídia' },
    {
      icon: 'download',
      title: `Os modelos de IA são baixados uma vez: ${gb(MODELS_GB)} GB`,
      body: `Em ${storagePath}\\modelos, com ${diskFreeGb} GB livres. A busca por palavras funciona antes do download terminar.`,
    },
  ]
  return (
    <div className="imp-first">
      <div className="imp-first__lead">
        <span className="imp-first__orb">
          <Orb size={148} intensity="clear" tracking glow="var(--fam-champagne-2)">
            <span className="imp-first__pearl" />
          </Orb>
        </span>
        <h1 className="t-display imp-first__title">Suas conversas, só aqui</h1>
        <div className="imp-first__actions">
          <button type="button" className="btn btn--primary" onClick={() => input.current?.click()}>
            Escolher a primeira conversa
          </button>
          <button type="button" className="btn" onClick={() => goStep('inicio')}>
            Ver como exportar
          </button>
        </div>
        <input ref={input} type="file" accept=".txt,.zip" multiple hidden onChange={() => goStep('detectado', true)} />
      </div>

      <ul className="imp-first__points">
        {points.map((p, i) => (
          <li key={p.icon} style={{ animationDelay: `${120 + i * 60}ms` }}>
            <span className="imp-first__icon" aria-hidden>
              <Glyph name={p.icon} />
            </span>
            <span>
              <strong>{p.title}</strong>
              <span className="imp-first__body">{p.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
