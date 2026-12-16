import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { UiTimeline } from '../../../../shared/api.ts'
import { personById, today, useDirectory } from '../../data/directory'
import { recall } from '../../data/bridge'
import { useIpc } from '../../data/useIpc'
import { Icon } from '../../components/Icon/Icon'
import { navigate, useHashRoute } from '../../router/useHashRoute'
import { setMorphOrigin } from '../../lib/flip'
import { hasFilters, makeAxis, placeMoments, type Axis, type Filters } from './model'
import { toMoments } from './moments'
import { useScrub } from './useScrub'
import { TimelineHeader } from './TimelineHeader'
import { TimelineFilters } from './TimelineFilters'
import { TimelineTrack } from './TimelineTrack'
import { TimelineOverview } from './TimelineOverview'
import { TimelineEmpty } from './TimelineEmpty'
import { TimelineLoading } from './TimelineLoading'
import { MomentSheet } from './MomentSheet'
import './LinhaDoTempoScreen.css'

/** width the moment sheet covers on the right (its clamp + margin) */
const sheetInset = () => Math.min(460, Math.max(380, window.innerWidth * 0.32)) + 24

/** The URL is the source of truth for the person filter and the open moment: every change keeps the rest of the query. */
function go(changes: { filters?: Filters; evento?: string | null }) {
  const params = new URLSearchParams(window.location.hash.split('?')[1])
  if (changes.filters) {
    if (changes.filters.personId) params.set('pessoa', changes.filters.personId)
    else params.delete('pessoa')
  }
  if (changes.evento) params.set('evento', changes.evento)
  else if (changes.evento === null) params.delete('evento')
  const qs = params.toString()
  navigate(`/linha-do-tempo${qs ? `?${qs}` : ''}`)
}
const setFilters = (filters: Filters) => go({ filters })

/** Route: #/linha-do-tempo, with optional ?evento=<id>, ?ano=2025 and ?pessoa=<id>. */
export function LinhaDoTempoScreen() {
  useDirectory()
  const { params } = useHashRoute()
  const q = useIpc('timeline:get', [], ['data:changed'])
  const data = q.data
  const axis = useMemo(() => {
    if (!data?.monthly.length) return undefined
    const first = [data.monthly[0].month, data.events[0]?.date].filter(Boolean).sort()[0]!
    const last = [data.monthly.at(-1)!.month, data.events.at(-1)?.date].filter(Boolean).sort().at(-1)!
    return makeAxis(first, last, today, data.events.map((e) => e.date))
  }, [data])

  if (!data || !axis) {
    return (
      <div className="tl">
        <div className="tl__top">
          <TimelineHeader years={[]} activeYear={0} onYear={() => {}} disabled summary={q.error ?? null} />
        </div>
        <div className="tl__stage">
          {!q.error && !data && <TimelineLoading />}
          {data && (
            <div className="tlempty" role="status">
              <p className="tlempty__title">Nenhuma mensagem ainda</p>
              <button type="button" className="btn" onClick={() => navigate('/importar')}>
                Importar conversa
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }
  return <TimelineView params={params} data={data} axis={axis} />
}

/** Monthly counts for one person, for the filtered ribbon. */
function usePersonCounts(axis: Axis, personId?: string) {
  const [counts, setCounts] = useState<{ id: string; counts: number[] }>()
  useEffect(() => {
    if (!personId) return
    let live = true
    recall.invoke('timeline:monthly', personId).then((m) => live && setCounts({ id: personId, counts: axis.counts(m) }))
    return () => {
      live = false
    }
  }, [axis, personId])
  return personId && counts?.id === personId ? counts.counts : undefined
}

function TimelineView({ params, data, axis }: { params: URLSearchParams; data: UiTimeline; axis: Axis }) {
  const pessoa = params.get('pessoa') ?? undefined
  const filters = useMemo<Filters>(() => ({ personId: pessoa && personById.has(pessoa) ? personById.get(pessoa)!.personId : undefined }), [pessoa])
  const moments = useMemo(() => toMoments(data.events), [data])
  const placed = useMemo(() => placeMoments(axis, moments), [axis, moments])
  const counts = useMemo(() => axis.counts(data.monthly), [axis, data])
  const messages = useMemo(() => new Map(data.messages.map((m) => [m.id, m])), [data])
  const selected = moments.find((m) => m.id === params.get('evento'))
  const inset = selected ? sheetInset() : 0

  const scrub = useScrub(
    axis.trackW,
    (viewW) => {
      const year = Number(params.get('ano'))
      if (selected) return (viewW - inset) / 2 - placed.find((p) => p.moment.id === selected.id)!.x
      if (axis.years.includes(year)) return 40 - axis.yearX(year)
      // most recent first: the last moment (or the archive's end) near the right edge
      const end = placed.at(-1)?.x ?? axis.trackW
      return viewW - end - 220
    },
    inset,
  )
  const { offset, viewW, scrollTo } = scrub

  const visible = useMemo(() => new Set(moments.filter((m) => !filters.personId || m.personIds.includes(filters.personId)).map((m) => m.id)), [moments, filters])
  const filteredCounts = usePersonCounts(axis, filters.personId)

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
  const activeYear = axis.monthAt(room / 2 - offset).year
  const total = `${moments.length} ${moments.length === 1 ? 'momento' : 'momentos'}`
  const filteredMessages = filteredCounts?.reduce((a, b) => a + b, 0) ?? 0

  return (
    <div className={`tl ${selected ? 'has-sheet' : ''}`}>
      <div className="tl__top">
        <TimelineHeader
          years={axis.years}
          activeYear={activeYear}
          onYear={(y) => scrollTo(40 - axis.yearX(y))}
          summary={
            hasFilters(filters) ? (
              <>
                {visible.size} de {total}, com {personById.get(filters.personId!)?.name}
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
        <TimelineFilters filters={filters} onChange={setFilters} moments={moments} />
      </div>
      <div className="tl__stage">
        <TimelineTrack
          axis={axis}
          counts={counts}
          scrub={scrub}
          placed={placed}
          visible={visible}
          selectedId={selected?.id}
          filteredCounts={filteredCounts}
          rightInset={inset}
          onOpen={open}
        />
        {moments.length === 0 && (
          <div className="tlempty" role="status">
            <p className="tlempty__title">Nenhum momento ainda</p>
            <button type="button" className="btn" onClick={() => navigate('/processamento')}>
              Ver processamento
            </button>
          </div>
        )}
        {hasFilters(filters) && moments.length > 0 && visible.size === 0 && <TimelineEmpty filters={filters} messageCount={filteredMessages} onClear={() => setFilters({})} />}
      </div>
      <div className="tl__overview">
        <TimelineOverview axis={axis} counts={counts} scrub={scrub} placed={placed} visible={visible} filteredCounts={filteredCounts} />
      </div>
      {selected && (
        <MomentSheet moment={selected} messages={messages} prev={moments[index - 1]} next={moments[index + 1]} onGo={(id) => go({ evento: id })} onClosed={closed} />
      )}
    </div>
  )
}
