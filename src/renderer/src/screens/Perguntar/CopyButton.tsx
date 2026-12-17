import { useEffect, useState } from 'react'
import './CopyButton.css'

type State = 'idle' | 'ok' | 'erro'
const labels: Record<State, string> = { idle: 'Copiar', ok: 'Copiada', erro: 'Não deu para copiar' }

/** Copies the answer with its numbered sources, so it stays checkable wherever it is pasted. */
export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<State>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const t = setTimeout(() => setState('idle'), 1800)
    return () => clearTimeout(t)
  }, [state])
  return (
    <button
      type="button"
      className="btn copybtn"
      aria-live="polite"
      onClick={() =>
        (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
          () => setState('ok'),
          () => setState('erro'),
        )
      }
    >
      {labels[state]}
    </button>
  )
}
