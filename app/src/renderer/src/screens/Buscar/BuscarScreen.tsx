import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { navigate } from '../../router/useHashRoute'
import { useHashParams } from './useHashParams'
import { useIpc } from '../../data/useIpc'
import { conversaPath, toResult, type Filters, type Order, type SearchResult } from './search/engine'
import { SearchRail } from './SearchRail'
import { SearchField } from './SearchField'
import { ResultsBar } from './ResultsBar'
import { ResultList } from './ResultList'
import { SearchStart } from './SearchStart'
import { NoResults } from './NoResults'
import { OtherWay } from '../../components/OtherWay/OtherWay'
import './BuscarScreen.css'

/** Wait for a pause in typing: with a key, each search embeds the query through Gemini. */
const TYPING_MS = 250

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

  const [settled, setSettled] = useState(q)
  useEffect(() => {
    const t = setTimeout(() => setSettled(q), TYPING_MS)
    return () => clearTimeout(t)
  }, [q])
  const query = useIpc('search', [{ query: settled.trim(), filters: JSON.parse(filterKey) as Filters, order }], ['data:changed'])
  // keep the previous answer on screen while the next one is on its way
  const last = useRef<SearchResult | null>(null)
  const fresh = useMemo(() => (query.data ? toResult(query.data) : null), [query.data])
  if (fresh) last.current = fresh
  const pending = query.loading || settled !== q
  const result = q.trim() ? (fresh ?? last.current) : null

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
      <SearchRail filters={filters} onChange={(patch) => set(patch)} />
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
            q.trim() ? null : <SearchStart onPick={(v) => set({ q: v }, true)} />
          ) : (
            <>
              {query.error && (
                <p className="buscar__error" role="alert">
                  A busca falhou: {query.error}
                </p>
              )}
              {(result.hitCount > 0 || pending) && <ResultsBar result={result} order={order} pending={pending} onChange={(patch) => set(patch)} />}
              {settled.trim() && <OtherWay lead="Quer a resposta em vez da lista?" action={`Perguntar “${settled.trim()}”`} icon="ask" to={`/perguntar?q=${encodeURIComponent(settled.trim())}`} />}
              {passages.length > 0 ? (
                <ResultList passages={passages} terms={result.terms} question={settled} order={order} active={active} onHover={setActive} />
              ) : !pending ? (
                <NoResults q={q} filters={filters} unfiltered={result.unfiltered} onChange={(patch) => set(patch)} />
              ) : null}
            </>
          )}
        </div>
      </section>
    </div>
  )
}
