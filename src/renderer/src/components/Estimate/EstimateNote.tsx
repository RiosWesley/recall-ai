import type { EngineMode } from '../../../../shared/api.ts'
import type { Estimate } from '../../../../shared/estimate.ts'
import { formatDate, plural } from '../../lib/format'
import './Estimate.css'

/** What the estimate rests on and leaves out, on demand. */
export function EstimateNote({ e, mode }: { e: Estimate; mode: EngineMode }) {
  const notes = [
    e.basis === 'seu-uso' ? 'Pelo que este computador já processou' : 'Por medições em conversas reais',
    mode === 'local' && e.basis === 'medido' ? 'Tempo medido numa RTX 3070' : null,
    e.mediaWaiting ? `${plural(e.mediaWaiting, 'arquivo de mídia fica', 'arquivos de mídia ficam')} de fora, esperando o leitor` : null,
    e.priceRise ? `Gemini dobra de preço em ${formatDate(e.priceRise)}` : null,
  ].filter(Boolean)
  return (
    <details className="rk-est__note">
      <summary>Detalhes</summary>
      <ul>
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </details>
  )
}
