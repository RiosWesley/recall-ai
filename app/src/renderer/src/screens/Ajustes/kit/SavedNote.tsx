import { useCallback, useEffect, useRef, useState } from 'react'
import { Glyph } from './Glyph'
import './SavedNote.css'

/** Settings apply at once; this returns a short note to confirm it, then it fades. */
export function useSaved(ms = 2600) {
  const [note, setNote] = useState<{ text: string; n: number }>()
  const timer = useRef<number>(undefined)
  const flash = useCallback(
    (text: string) => {
      window.clearTimeout(timer.current)
      setNote((prev) => ({ text, n: (prev?.n ?? 0) + 1 }))
      timer.current = window.setTimeout(() => setNote(undefined), ms)
    },
    [ms],
  )
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return [note, flash] as const
}

/** Quiet, polite live region. Keyed by count so a repeated change re-announces. */
export function SavedNote({ note }: { note?: { text: string; n: number } }) {
  return (
    <p className="rk-saved" role="status" aria-live="polite">
      {note && (
        <span key={note.n} className="rk-saved__in">
          <Glyph name="check" size={14} />
          {note.text}
        </span>
      )}
    </p>
  )
}
