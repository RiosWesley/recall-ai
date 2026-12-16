import { useState } from 'react'
import { Icon } from '../../components/Icon/Icon'
import './AskField.css'

interface Props {
  onAsk: (text: string) => void
  placeholder: string
  label: string
  autoFocus?: boolean
}

/** A question in plain words. Enter asks; the button stays disabled until there is something to ask. */
export function AskField({ onAsk, placeholder, label, autoFocus }: Props) {
  const [text, setText] = useState('')
  const ready = text.trim().length > 2
  return (
    <form
      className="askfield"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onAsk(text.trim())
      }}
    >
      <Icon name="ask" />
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={label} autoFocus={autoFocus} spellCheck={false} />
      <button type="submit" className="btn btn--primary askfield__go" disabled={!ready}>
        Perguntar
      </button>
    </form>
  )
}
