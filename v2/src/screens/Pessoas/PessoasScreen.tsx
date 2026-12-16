import { useCallback, useMemo, useState } from 'react'
import { data, personById, USER_ID, circleLabels } from '../../fixtures/index.ts'
import { navigate, useHashRoute } from '../../router/useHashRoute'
import { setMorphOrigin } from '../../lib/flip'
import { PeopleGraph } from './graph/PeopleGraph'
import { GraphState } from './graph/GraphState'
import { PessoasIntro } from './PessoasIntro'
import { PersonSheet } from './sheet/PersonSheet'
import type { MergeDecision } from './sheet/MergeCard'
import { usePeopleModel, periodLabels, type Filters } from './model'
import './PessoasScreen.css'

const ALL: Filters = { circle: 'todos', period: 'tudo', chatId: 'todas' }
/** Width the person sheet covers: its clamp(380px, 32vw, 480px) plus the 12px gap. */
const sheetInset = () => Math.min(480, Math.max(380, window.innerWidth * 0.32)) + 12

/** The people graph: the product's hero. Route: #/pessoas or #/pessoas/<personId>. */
export function PessoasScreen() {
  const route = useHashRoute()
  const [filters, setFilters] = useState<Filters>(ALL)
  const [decisions, setDecisions] = useState<Record<string, MergeDecision>>({})

  const accepted = useMemo(() => Object.keys(decisions).filter((id) => decisions[id] === 'aceita'), [decisions])
  const model = usePeopleModel(filters, accepted)
  // a merged-away id in the URL resolves to the person it became
  const rawId = route.segments[1]
  // data-region states, reachable for review as #/pessoas?estado=carregando|erro
  const estado = route.params.get('estado')
  const regionState = estado === 'carregando' || estado === 'erro' ? estado : undefined
  const selectedId = rawId && model.alias.has(rawId) ? model.alias.get(rawId) : rawId && personById.has(rawId) && rawId !== USER_ID ? rawId : undefined

  const pending = data.merges.filter((m) => m.confidence >= 0.5 && !decisions[m.id])
  const mergePairs = pending.map((m) => ({ id: m.id, a: m.personIds[0], b: m.personIds[1] }))
  const visible = model.nodes.filter((n) => n.person.id !== USER_ID && !n.muted).length

  const select = useCallback((id: string, orb: Element | null) => {
    setMorphOrigin(id, orb)
    navigate(`/pessoas/${id}`)
  }, [])
  const openMerge = useCallback((id: string) => {
    setMorphOrigin(id, document.querySelector(`[data-node="${id}"] .gnode__scale`))
    navigate(`/pessoas/${id}`)
  }, [])
  const closed = useCallback(() => {
    const id = window.location.hash.split('/')[2]
    navigate('/pessoas')
    // return focus to the orb the sheet came from
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-node="${id}"]`)?.focus({ preventScroll: true }))
  }, [])
  const aliases = useMemo(() => [...model.alias].filter(([, to]) => to === selectedId).map(([from]) => from), [model.alias, selectedId])

  return (
    <div className="pessoas">
      <PessoasIntro filters={filters} onFilters={setFilters} visibleCount={visible} total={model.nodes.length - 1} pendingMerges={pending} onOpenMerge={openMerge} />
      <div className="pessoas__stage">
        {regionState ? (
          <GraphState state={regionState} />
        ) : (
          <PeopleGraph
            model={model}
            selectedId={selectedId}
            mergePairs={mergePairs}
            onSelect={select}
            rightInset={selectedId ? sheetInset() : 0}
          />
        )}
        {!regionState && visible === 0 && (
          <div className="pessoas__empty" role="status">
            <p>
              Ninguém {filters.circle !== 'todos' ? `de ${circleLabels[filters.circle]} ` : ''}aparece nas conversas
              {filters.period !== 'tudo' ? ` dos ${periodLabels[filters.period].toLowerCase()}` : ''} com esses filtros.
            </p>
            <button type="button" className="btn" onClick={() => setFilters(ALL)}>
              Mostrar todas as pessoas
            </button>
          </div>
        )}
      </div>
      {selectedId && !regionState && (
        <PersonSheet
          personId={selectedId}
          aliases={aliases}
          messages={model.messages}
          chats={model.chats}
          decisions={decisions}
          onDecide={(id, d) => setDecisions((all) => ({ ...all, [id]: d }))}
          onClosed={closed}
        />
      )}
    </div>
  )
}
