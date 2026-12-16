import { useCallback, useEffect, useMemo, useRef } from 'react'
import { personById, type Circle } from '../../fixtures/index.ts'
import { Icon } from '../../components/Icon/Icon'
import { navigate, useHashRoute } from '../../router/useHashRoute'
import { setMorphOrigin } from '../../lib/flip'
import { END_YEAR, hasFilters, matches, messagesFor, monthAt, monthlyCounts, NOW_X, placeMoments, TRACK_W, yearX, YEARS, type Filters } from './model'
import { kindLabels, momentById, moments, type Kind } from './moments'
import { useScrub } from './useScrub'
import { TimelineHeader } from './TimelineHeader'
import { TimelineFilters } from './TimelineFilters'
import { TimelineTrack } from './TimelineTrack'
import { TimelineOverview } from './TimelineOverview'
import { TimelineEmpty } from './TimelineEmpty'
import { TimelineLoading } from './TimelineLoading'
import { MomentSheet } from './MomentSheet'
import './LinhaDoTempoScreen.css'

const placed = placeMoments(moments)
const total = `${moments.length} momentos`
/** width the moment sheet covers on the right (its clamp + margin) */
const sheetInset = () => Math.min(460, Math.max(380, window.innerWidth * 0.32)) + 24

function filtersFrom(params: URLSearchParams): Filters {
  const personId = params.get('pessoa') ?? undefined
  const circle = params.get('circulo') ?? undefined
  const kind = params.get('tipo') ?? undefined
  return {
    personId: personId && personById.has(personId) ? personId : undefined,
    circle: circle && ['familia', 'faculdade', 'trabalho', 'corrida', 'casa'].includes(circle) ? (circle as Circle) : undefined,
    kind: kind && kind in kindLabels ? (kind as Kind) : undefined,
  }
}

/** The URL is the source of truth for filters and the open moment: every change keeps the rest of the query. */
function go(changes: { filters?: Filters; evento?: string | null }) {
  const params = new URLSearchParams(window.location.hash.split('?')[1])
  if (changes.filters) {
    const f = changes.filters
    const entries: [string, string | undefined][] = [['pessoa', f.personId], ['circulo', f.circle], ['tipo', f.kind]]
    for (const [k, v] of entries) {
      if (v) params.set(k, v)
      else params.delete(k)
    }
  }
  if (changes.evento) params.set('evento', changes.evento)
  else if (changes.evento === null) params.delete('evento')
  const qs = params.toString()
  navigate(`/linha-do-tempo${qs ? `?${qs}` : ''}`)
}
const setFilters = (filters: Filters) => go({ filters })

/**
 * Route: #/linha-do-tempo, with optional ?evento=<id>, ?ano=2025, ?pessoa=<id>,
 * ?circulo=<circle>, ?tipo=<kind> and ?estado=carregando (capture states).
 */
export function LinhaDoTempoScreen() {
  const { params } = useHashRoute()
  if (params.get('estado') === 'carregando') {
    return (
      <div className="tl">
        <div className="tl__top">
          <TimelineHeader activeYear={END_YEAR} onYear={() => {}} disabled summary={null} />
        </div>
        <div className="tl__stage">
          <TimelineLoading />
        </div>
      </div>
    )
  }
  return <TimelineView params={params} />
}

function TimelineView({ params }: { params: URLSearchParams }) {
  // keyed on the strings: params is a new object on every render (and the axis re-renders every drag frame)
  const [pessoa, circulo, tipo] = ['pessoa', 'circulo', 'tipo'].map((k) => params.get(k))
  const filters = useMemo(() => filtersFrom(params), [pessoa, circulo, tipo]) // eslint-disable-line react-hooks/exhaustive-deps
  const selected = momentById.get(params.get('evento') ?? '')
  const inset = selected ? sheetInset() : 0

  const scrub = useScrub(TRACK_W, (viewW) => {
    const year = Number(params.get('ano'))
    if (selected) return (viewW - inset) / 2 - placed.find((p) => p.moment.id === selected.id)!.x
    if (YEARS.includes(year)) return 40 - yearX(year)
    return viewW - NOW_X - 220 // most recent first: today near the right edge
  }, inset)
  const { offset, viewW, scrollTo } = scrub

  const visible = useMemo(() => new Set(moments.filter((m) => matches(m, filters)).map((m) => m.id)), [filters])
  const narrowed = useMemo(() => (filters.personId || filters.circle ? messagesFor(filters) : undefined), [filters])
  const filteredCounts = useMemo(() => narrowed && monthlyCounts(narrowed), [narrowed])

  // a moment chosen from the sheet's previous/next buttons glides into the open part of the axis
  const firstSelection = useRef(true)
  useEffect(() => {
    if (firstSelection.current) {
      firstSelection.current = false
      return
    }
    const p = selected && placed.find((q) => q.moment.id === selected.id)
    if (p) scrollTo((viewW - sheetInset()) / 2 - p.x)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id])

  const open = useCallback((id: string, orb: Element | null) => {
    setMorphOrigin(id, orb)
    go({ evento: id })
  }, [])
  const closed = useCallback(() => {
    const id = new URLSearchParams(window.location.hash.split('?')[1]).get('evento')
    go({ evento: null })
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-moment="${id}"]`)?.focus({ preventScroll: true }))
  }, [])

  const index = selected ? moments.indexOf(selected) : -1
  const room = viewW - inset
  const activeYear = monthAt(room / 2 - offset).year

  return (
    <div className={`tl ${selected ? 'has-sheet' : ''}`}>
      <div className="tl__top">
        <TimelineHeader
          activeYear={activeYear}
          onYear={(y) => scrollTo(40 - yearX(y))}
          summary={
            hasFilters(filters) ? (
              <>
                {visible.size} de {moments.length} momentos{filters.personId ? `, com ${personById.get(filters.personId)!.name}` : ''}
                <button type="button" className="tlhead__clear" onClick={() => setFilters({})}>
                  <Icon name="close" size={12} />
                  Limpar filtros
                </button>
              </>
            ) : (
              total
            )
          }
        />
        <TimelineFilters filters={filters} onChange={setFilters} />
      </div>
      <div className="tl__stage">
        <TimelineTrack
          scrub={scrub}
          placed={placed}
          visible={visible}
          selectedId={selected?.id}
          filteredCounts={filteredCounts}
          rightInset={inset}
          onOpen={open}
        />
        {hasFilters(filters) && visible.size === 0 && (
          <TimelineEmpty filters={filters} messageCount={narrowed?.length ?? 0} onClear={() => setFilters({})} />
        )}
      </div>
      <div className="tl__overview">
        <TimelineOverview scrub={scrub} placed={placed} visible={visible} filteredCounts={filteredCounts} />
      </div>
      {selected && (
        <MomentSheet
          moment={selected}
          prev={moments[index - 1]}
          next={moments[index + 1]}
          onGo={(id) => go({ evento: id })}
          onClosed={closed}
        />
      )}
    </div>
  )
}
