import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon/Icon'
import './AskField.css'

interface Props {
  onAsk: (text: string) => void
  placeholder: string
  label: string
  autoFocus?: boolean
  /** the start of a question; remount with a new key to start another */
  initial?: string
}

/** A question in plain words. Enter asks; the button stays disabled until there is something to ask. */
export function AskField({ onAsk, placeholder, label, autoFocus, initial = '' }: Props) {
  const [text, setText] = useState(initial)
  const input = useRef<HTMLInputElement>(null)
  const ready = text.trim().length > 2

  // a started question waits with the caret at its end, where the rest goes
  useEffect(() => {
    if (initial) input.current?.setSelectionRange(initial.length, initial.length)
  }, [initial])

  return (
    <form
      className="askfield"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onAsk(text.trim())
      }}
    >
      <Icon name="ask" />
      <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={label} autoFocus={autoFocus} spellCheck={false} />
      <button type="submit" className="btn btn--primary askfield__go" disabled={!ready}>
        Perguntar
      </button>
    </form>
  )
}
