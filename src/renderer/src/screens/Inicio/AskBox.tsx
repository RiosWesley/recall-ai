import { useState } from 'react'
import { Icon } from '../../components/Icon/Icon'
import { navigate } from '../../router/useHashRoute'
import './AskBox.css'

/** One field for both ways in: Enter asks in Perguntar, the second button looks the words up in Buscar. */
export function AskBox() {
  const [text, setText] = useState('')
  const value = text.trim()
  const ready = value.length > 2
  return (
    <form
      className="askbox"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) navigate(`/perguntar?p=${encodeURIComponent(value)}`)
      }}
    >
      <Icon name="ask" />
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Pergunte algo às suas conversas" aria-label="Pergunta ou busca" spellCheck={false} />
      <button type="button" className="btn askbox__search" disabled={!value} onClick={() => navigate(`/buscar?q=${encodeURIComponent(value)}`)}>
        <Icon name="search" size={16} />
        Buscar
      </button>
      <button type="submit" className="btn btn--primary" disabled={!ready}>
        Perguntar
      </button>
    </form>
  )
}
