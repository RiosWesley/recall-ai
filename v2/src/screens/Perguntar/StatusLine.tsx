import { data } from '../../fixtures/index.ts'
import { plural } from '../../lib/format'
import type { Answer } from './answers'
import type { Phase } from './useAnswerStream'
import './StatusLine.css'

interface Props {
  /** 'lendo' or 'escrevendo'; a finished answer shows no status */
  phase: Phase
  kind: Answer['kind']
  /** source messages being read */
  count: number
  onSkip: () => void
}

const all = `${data.messages.length} mensagens`

/** What the engine is doing while the answer arrives, with a way to skip the wait. */
export function StatusLine({ phase, kind, count, onSkip }: Props) {
  const text =
    phase === 'escrevendo'
      ? 'Escrevendo a resposta…'
      : kind === 'contagem'
        ? `Contando em ${all}…`
        : count
          ? `Lendo ${plural(count, 'mensagem', 'mensagens')}…`
          : `Procurando em ${all}…`
  return (
    <p className="sline" role="status">
      <span className="sline__dot" aria-hidden />
      {text}
      <button type="button" className="sline__skip" onClick={onSkip}>
        Mostrar agora
      </button>
    </p>
  )
}
