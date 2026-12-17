import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Icon } from '../../components/Icon/Icon'
import { navigate, useHashRoute } from '../../router/useHashRoute'
import { TopResults } from './TopResults'
import { useTopResults, type TopItem } from './useTopResults'
import './TopSearch.css'

const enc = encodeURIComponent

/**
 * The search field in the title bar. Typing anywhere (or Ctrl+K) lands here (useDirectTyping);
 * results drop down as you type, the arrows walk them, Enter opens the one chosen or every result in
 * Buscar, Ctrl+Enter asks the same words in Perguntar, and Esc closes.
 */
export function TopSearch({ ref: field }: { ref: RefObject<HTMLInputElement | null> }) {
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const { groups, terms, settled } = useTopResults(open ? q : '')
  const items = groups.flatMap((g) => g.items)
  const query = q.trim()

  useEffect(() => setActive(-1), [q])
  // a new place starts with a clean field (a link, the dock, a result)
  const where = useHashRoute().segments.join('/')
  useEffect(() => {
    setOpen(false)
    setQ('')
  }, [where])

  const close = (clear: boolean) => {
    setOpen(false)
    if (clear) setQ('')
    field.current?.blur()
  }
  const go = (path: string) => {
    close(true)
    navigate(path)
  }
  const pick = (item: TopItem) => go(item.path)
  const toSearch = () => query && go(`/buscar?q=${enc(query)}`)
  const toAsk = () => query && go(`/perguntar?q=${enc(query)}`)

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) toAsk()
      else if (items[active]) pick(items[active])
      else toSearch()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!items.length) return
      const next = e.key === 'ArrowDown' ? Math.min(active + 1, items.length - 1) : Math.max(active - 1, -1)
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    }
  }

  const showing = open && !!query
  return (
    <div
      ref={box}
      className={`tsearch ${showing ? 'is-open' : ''}`}
      onBlur={(e) => !box.current?.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <label className="tsearch__field">
        <Icon name="search" size={16} />
        <input
          ref={field}
          type="search"
          value={q}
          spellCheck={false}
          placeholder="Buscar nas conversas"
          aria-label="Buscar nas conversas"
          role="combobox"
          aria-expanded={showing}
          aria-controls={listId}
          aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
          onFocus={() => setOpen(true)}
          onChange={(e) => (setQ(e.target.value), setOpen(true))}
          onKeyDown={onKey}
        />
        {!q && <kbd aria-hidden>Ctrl K</kbd>}
      </label>
      {showing && (
        <TopResults
          id={listId}
          query={query}
          groups={groups}
          terms={terms}
          settled={settled}
          active={active}
          onHover={setActive}
          onPick={pick}
          onSearch={toSearch}
          onAsk={toAsk}
        />
      )}
    </div>
  )
}
