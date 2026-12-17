import { useState } from 'react'
import { recall } from '../../data/bridge'
import './MarkAnswer.css'

interface Props {
  question: string
  /** the message, or every matched message of a passage */
  messageIds: string[]
  className?: string
}

/**
 * Saves "this message answers this question" as a gold case, so search can be measured
 * on the user's own chats (eval/real.ts). Cases are listed and removed in Ajustes › Avaliação.
 */
export function MarkAnswer({ question, messageIds, className = '' }: Props) {
  const [state, setState] = useState<'idle' | 'saved' | 'failed'>('idle')
  if (!question.trim()) return null
  const mark = () =>
    recall.invoke('evalCases:add', question, messageIds).then(
      () => setState('saved'),
      () => setState('failed'),
    )
  return (
    <button type="button" className={`mark-answer ${state === 'saved' ? 'is-saved' : ''} ${className}`} disabled={state === 'saved'} onClick={mark}>
      {state === 'saved' ? 'Marcada como resposta' : state === 'failed' ? 'Não salvou, tentar de novo' : 'É a resposta certa'}
    </button>
  )
}
