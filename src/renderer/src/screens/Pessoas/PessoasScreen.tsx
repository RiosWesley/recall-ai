import { useCallback, useState } from 'react'
import { chats, useDirectory } from '../../data/directory'
import { navigate, useHashRoute } from '../../router/useHashRoute'
import { setMorphOrigin } from '../../lib/flip'
import { PeopleGraph } from './graph/PeopleGraph'
import { GraphState } from './graph/GraphState'
import { PessoasIntro } from './PessoasIntro'
import { PeopleHighlights } from './PeopleHighlights'
import { PersonSheet } from './sheet/PersonSheet'
import { usePeopleModel, periodLabels, type Filters } from './model'
import { usePeopleActions } from './actions'
import { MentionReview, REVIEW_ID } from './mentions/MentionReview'
import { useIpc } from '../../data/useIpc'
import './PessoasScreen.css'

const ALL: Filters = { period: 'tudo', chatId: 'todas' }
/** Height the capsules over the map hold: their 56px, the top margin and some air. */
const HIGHLIGHTS_INSET = 104
/** The floating dock covers the foot of the stage: its height and its distance from the edge. */
const DOCK_INSET = 72
/** Width the person sheet covers: its clamp(380px, 32vw, 480px) plus the 12px gap. */
const sheetInset = () => Math.min(480, Math.max(380, window.innerWidth * 0.32)) + 12

/** The people map. Route: #/pessoas or #/pessoas/<personId>. */
export function PessoasScreen() {
  useDirectory()
  const route = useHashRoute()
  const [filters, setFilters] = useState<Filters>(ALL)
  const { model, error } = usePeopleModel(filters)
  const { decisions, actions, error: actionError } = usePeopleActions()
  const review = useIpc('mentions:list', [], ['data:changed'])

  const reviewing = route.segments[1] === REVIEW_ID
  const rawId = reviewing ? undefined : route.segments[1]
  // an id from before a join (a chat's participant) opens the person it is part of now
  const selectedId = rawId && model && !rawId.startsWith('n:') ? (model.people.has(rawId) ? rawId : [...model.people.values()].find((p) => p.participantIds.includes(rawId))?.id) : rawId
  const selected = selectedId ? model?.people.get(selectedId) : undefined

  const select = useCallback((id: string, orb: Element | null) => {
    setMorphOrigin(id, orb)
    navigate(`/pessoas/${id}`)
  }, [])
  const openPerson = useCallback((id: string) => {
    setMorphOrigin(id, document.querySelector(`[data-node="${id}"] .gnode__scale`))
    navigate(`/pessoas/${encodeURIComponent(id)}`)
  }, [])
  const closed = useCallback(() => {
    const id = window.location.hash.split('/')[2]
    navigate('/pessoas')
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-node="${id}"]`)?.focus({ preventScroll: true }))
  }, [])

  if (!chats.length) return <GraphState state="vazio" />
  if (!model) return <GraphState state={error ? 'erro' : 'carregando'} detail={error ?? undefined} />

  const visible = model.nodes.filter((n) => !n.person.isSelf && !n.muted).length
  const drawn = model.nodes.filter((n) => !n.person.isSelf).length
  const mergePairs = model.suggestions.map((s) => ({ id: `${s.keep}|${s.join}`, a: s.keep, b: s.join }))

  return (
    <div className="pessoas">
      <PessoasIntro
        filters={filters}
        onFilters={setFilters}
        visibleCount={visible}
        drawnCount={drawn}
        total={model.total}
        suggestions={model.suggestions}
        people={model.people}
        mentioned={model.mentioned}
        questions={review.data?.questions.length ?? 0}
        reviewing={reviewing}
        onReview={() => navigate(`/pessoas/${REVIEW_ID}`)}
        selectedId={selectedId}
        onOpenPerson={openPerson}
        error={actionError}
      />
      <div className="pessoas__stage">
        <PeopleGraph model={model} selectedId={selected?.id} mergePairs={mergePairs} onSelect={select} rightInset={selected || reviewing ? sheetInset() : 0} topInset={HIGHLIGHTS_INSET} bottomInset={DOCK_INSET} />
        <PeopleHighlights />
        {visible === 0 && model.total > 0 && (
          <div className="pessoas__empty" role="status">
            <p>Ninguém escreveu {filters.period !== 'tudo' ? `nos ${periodLabels[filters.period].toLowerCase()}` : 'nessa conversa'}.</p>
            <button type="button" className="btn" onClick={() => setFilters(ALL)}>
              Mostrar todas as pessoas
            </button>
          </div>
        )}
      </div>
      {selectedId && (
        <PersonSheet personId={selectedId} people={model.people} suggestions={model.suggestions} mentioned={model.mentioned} decisions={decisions} actions={actions} onClosed={closed} />
      )}
      {reviewing && <MentionReview people={model.people} decisions={decisions} actions={actions} onClosed={() => navigate('/pessoas')} />}
    </div>
  )
}
