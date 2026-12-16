import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { navigate } from '../../router/useHashRoute'
import { useHashParams } from './useHashParams'
import { conversaPath, search, type Filters, type Order } from './search/engine'
import { SearchRail } from './SearchRail'
import { SearchField } from './SearchField'
import { ResultsBar } from './ResultsBar'
import { ResultList } from './ResultList'
import { SearchStart } from './SearchStart'
import { NoResults } from './NoResults'
import './BuscarScreen.css'

/** The meaning pass runs after the word pass; this is how long the mock lets it take. */
const MEANING_MS = 260

/** Search by words and by meaning. State: #/buscar?q=&pessoa=&conversa=&de=&ate=&enviou=&ordem= */
export function BuscarScreen() {
  const { params, set } = useHashParams()
  const q = params.get('q') ?? ''
  const order: Order = params.get('ordem') === 'data' ? 'data' : 'relevancia'
  const filters: Filters = {
    pessoa: params.get('pessoa') ?? undefined,
    conversa: params.get('conversa') ?? undefined,
    de: params.get('de') ?? undefined,
    ate: params.get('ate') ?? undefined,
    enviou: (params.get('enviou') as Filters['enviou']) ?? undefined,
  }
  const filterKey = JSON.stringify(filters)

  // words answer at once; meaning arrives a beat later and never blocks typing
  const [meaningFor, setMeaningFor] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setMeaningFor(q), MEANING_MS)
    return () => clearTimeout(t)
  }, [q])
  const meaningReady = meaningFor === q

  const result = useMemo(
    () => (q.trim() ? search(q, JSON.parse(filterKey) as Filters, order, meaningReady) : null),
    [q, filterKey, order, meaningReady],
  )

  const [active, setActive] = useState(0)
  useEffect(() => setActive(0), [q, filterKey, order])
  const passages = result?.passages ?? []

  const field = useRef<HTMLInputElement>(null)
  // "/" focuses the field from anywhere except another text control
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, [contenteditable], dialog')) return
      e.preventDefault()
      field.current?.focus()
      field.current?.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const open = (i: number) => {
    const p = passages[i]
    if (p) navigate(conversaPath(p.chatId, p.key))
  }
  const onFieldKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!passages.length) return
    if (e.key === 'Enter') return (e.preventDefault(), open(active))
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const next = e.key === 'ArrowDown' ? Math.min(active + 1, passages.length - 1) : Math.max(active - 1, 0)
    setActive(next)
    // follow the keys instantly; pointer hover never scrolls
    document.getElementById(`res-${passages[next].key}`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div className="buscar">
      <SearchRail filters={filters} onChange={(patch) => set(patch)} people={Boolean(result)} />
      <section className="buscar__main" aria-label="Resultados">
        <div className="buscar__column">
          <SearchField
            ref={field}
            value={q}
            onChange={(v) => set({ q: v })}
            onKeyDown={onFieldKey}
            activeId={result && passages[active] ? `res-${passages[active].key}` : undefined}
          />
          {!result ? (
            <SearchStart onPick={(v) => set({ q: v }, true)} person={filters.pessoa} onPerson={(pessoa) => set({ pessoa })} />
          ) : (
            <>
              {(result.hitCount > 0 || !meaningReady) && <ResultsBar result={result} order={order} meaningReady={meaningReady} onChange={(patch) => set(patch)} />}
              {passages.length > 0 ? (
                <ResultList passages={passages} terms={result.terms} order={order} active={active} onHover={setActive} />
              ) : meaningReady ? (
                <NoResults q={q} filters={filters} unfiltered={result.unfiltered} onChange={(patch) => set(patch)} />
              ) : null}
            </>
          )}
        </div>
      </section>
    </div>
  )
}
