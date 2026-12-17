import type { EngineMode } from '../../../../shared/api.ts'
import type { Estimate } from '../../../../shared/estimate.ts'
import { formatDate, plural } from '../../lib/format'
import './Estimate.css'

/** Says it is an estimate and what it rests on, and what it leaves out. */
export function EstimateNote({ e, mode }: { e: Estimate; mode: EngineMode }) {
  const notes = [
    e.basis === 'seu-uso' ? 'Estimativa a partir do que este computador já processou neste modo.' : 'Estimativa a partir de medições em conversas reais; cada conversa varia.',
    mode === 'local' && e.basis === 'medido' ? 'O tempo foi medido numa RTX 3070; outra placa pode ser bem mais lenta ou mais rápida.' : null,
    e.mediaWaiting ? `${plural(e.mediaWaiting, 'arquivo de mídia espera', 'arquivos de mídia esperam')} o leitor de mídia e não entra na conta.` : null,
    e.priceRise ? `O preço do Gemini dobra em ${formatDate(e.priceRise)}; a conta usa o preço de hoje.` : null,
  ].filter(Boolean)
  return <p className="rk-est__note">{notes.join(' ')}</p>
}
