import type { KeyboardEvent, RefObject } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import { ConvIcon } from '../ConvIcon'
import './InChatSearch.css'

interface Props {
  inputRef: RefObject<HTMLInputElement | null>
  query: string
  onQuery: (q: string) => void
  count: number
  index: number
  onStep: (d: 1 | -1) => void
}

/** Literal search inside this conversation. "/" focuses it; Enter and Shift+Enter walk the hits. */
export function InChatSearch({ inputRef, query, onQuery, count, index, onStep }: Props) {
  const active = query.trim().length >= 2
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && count) onStep(e.shiftKey ? -1 : 1)
    else if (e.key === 'Escape') {
      if (query) onQuery('')
      else inputRef.current?.blur()
    } else return
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <div className={`csearch ${active ? 'is-active' : ''}`} role="search">
      <Icon name="search" size={16} />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={onKey}
        placeholder="Buscar nesta conversa"
        aria-label="Buscar nesta conversa"
        aria-describedby="csearch-status"
      />
      {!query && (
        <kbd className="csearch__kbd" aria-hidden>
          /
        </kbd>
      )}
      <span id="csearch-status" className="csearch__status" aria-live="polite">
        {active ? (count ? `${index + 1} de ${count}` : 'Nada') : ''}
      </span>
      {active && (
        <span className="csearch__steps">
          <button type="button" onClick={() => onStep(-1)} disabled={!count} aria-label="Resultado anterior" title="Anterior (Shift+Enter)">
            <ConvIcon name="arrowUp" size={16} />
          </button>
          <button type="button" onClick={() => onStep(1)} disabled={!count} aria-label="Próximo resultado" title="Próximo (Enter)">
            <ConvIcon name="arrowDown" size={16} />
          </button>
        </span>
      )}
    </div>
  )
}
