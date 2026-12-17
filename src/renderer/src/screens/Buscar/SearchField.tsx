import type { KeyboardEvent, Ref } from 'react'
import { Icon } from '../../components/Icon/Icon'
import './SearchField.css'

interface Props {
  ref?: Ref<HTMLInputElement>
  value: string
  onChange: (v: string) => void
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void
  /** result highlighted by the arrow keys */
  activeId?: string
}

/** The one field. Results update as you type; arrows move, Enter opens, Esc clears. */
export function SearchField({ ref, value, onChange, onKeyDown, activeId }: Props) {
  return (
    <div className="sfield">
      <Icon name="search" />
      <input
        ref={ref}
        type="search"
        value={value}
        autoFocus
        data-direct-typing
        spellCheck={false}
        placeholder="Palavras, um nome ou um trecho da mensagem"
        aria-label="Buscar nas suas conversas"
        role="combobox"
        aria-expanded={Boolean(activeId)}
        aria-controls="buscar-resultados"
        aria-activedescendant={activeId}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault()
            onChange('')
          } else onKeyDown(e)
        }}
      />
      {value ? (
        <button type="button" className="sfield__clear" aria-label="Limpar busca" 
          onClick={(e) => {
            onChange('')
            e.currentTarget.parentElement?.querySelector('input')?.focus()
          }}
        >
          <Icon name="close" size={16} />
        </button>
      ) : (
        <kbd className="sfield__kbd" aria-hidden>
          /
        </kbd>
      )}
    </div>
  )
}
