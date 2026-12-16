import { plural } from '../../lib/format'
import type { Phase } from './useAsk'
import './StatusLine.css'

interface Props {
  /** 'lendo' or 'escrevendo'; a finished answer shows no status */
  phase: Phase
  /** messages handed to the model */
  reading: number
}

/** What the engine is doing while the answer arrives. */
export function StatusLine({ phase, reading }: Props) {
  const text =
    phase === 'escrevendo' ? 'Escrevendo a resposta…' : reading ? `Lendo ${plural(reading, 'mensagem', 'mensagens')}…` : 'Procurando nas suas conversas…'
  return (
    <p className="sline" role="status">
      <span className="sline__dot" aria-hidden />
      {text}
    </p>
  )
}
