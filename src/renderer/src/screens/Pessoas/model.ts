import { useMemo, useRef } from 'react'
import { chats, today } from '../../data/directory'
import { useIpc } from '../../data/useIpc'
import type { UiJoinSuggestion, UiMentioned, UiPerson } from '../../../../shared/api.ts'
import type { Bounds } from './graph/usePanZoom'
import { computeLayout, graphBounds, orbBounds, radiusFor, USER_RADIUS, type LayoutPoint } from './graph/layout'

export type Period = 'tudo' | '12m' | '90d'

export interface Filters {
  period: Period
  chatId: string | 'todas'
}

export const periodLabels: Record<Period, string> = { tudo: 'Tudo', '12m': 'Últimos 12 meses', '90d': 'Últimos 90 dias' }

/** The map draws the people you hear from most; the rest stay reachable from search and links. */
export const MAX_NODES = 80

function sinceFor(p: Period) {
  if (p === 'tudo') return undefined
  const d = new Date(`${today}T12:00:00`)
  d.setDate(d.getDate() - (p === '12m' ? 365 : 90))
  return d.toISOString().slice(0, 10)
}

export interface Edge {
  a: string
  b: string
  /** chats the two share */
  weight: number
}

export interface GraphNode {
  person: UiPerson
  x: number
  y: number
  r: number
  /** radius with all of time; the orb renders at this size and scales by r / baseR */
  baseR: number
  muted: boolean
}

export interface PeopleModel {
  nodes: GraphNode[]
  edges: Edge[]
  byId: Map<string, GraphNode>
  layout: Map<string, LayoutPoint>
  bounds: Bounds
  limits: Bounds
  /** everyone but you */
  total: number
  suggestions: UiJoinSuggestion[]
  people: Map<string, UiPerson>
  /** people only talked about: listed beside the map, never drawn on it */
  mentioned: UiMentioned[]
}

/** People who share chats, by person id: a person joined across chats counts each chat once. */
function shareEdges(ids: Set<string>): Edge[] {
  const edges = new Map<string, Edge>()
  for (const c of chats) {
    const members = [...new Set(c.participants.map((p) => p.personId))].filter((id) => ids.has(id))
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const [a, b] = members[i] < members[j] ? [members[i], members[j]] : [members[j], members[i]]
        const e = edges.get(`${a}|${b}`) ?? { a, b, weight: 0 }
        e.weight++
        edges.set(`${a}|${b}`, e)
      }
    }
  }
  return [...edges.values()]
}

/** Everything the Pessoas screen draws: people grouped by the main process, sized by the filters. */
export function usePeopleModel(filters: Filters): { model?: PeopleModel; error: string | null } {
  const scope = { since: sinceFor(filters.period), chatId: filters.chatId === 'todas' ? undefined : filters.chatId }
  const q = useIpc('people:list', [scope], ['data:changed'])
  // while a new filter loads, the map keeps showing the last answer instead of blanking
  const last = useRef(q.data)
  if (q.data) last.current = q.data
  const data = q.data ?? last.current
  const list = data?.people

  // placement depends only on who is drawn and their all-time size, never on the filters
  const shape = list
    ?.filter((p) => p.isSelf)
    .concat(list.filter((p) => !p.isSelf).slice(0, MAX_NODES))
    .map((p) => `${p.id}:${p.messages}`)
    .join(',')
  const placed = useMemo(() => {
    if (!list) return undefined
    const drawn = [...list.filter((p) => p.isSelf), ...list.filter((p) => !p.isSelf).slice(0, MAX_NODES)]
    const layout = computeLayout(drawn.map((p) => ({ id: p.id, volume: p.messages, isUser: p.isSelf })))
    return { drawn: drawn.map((p) => p.id), layout, bounds: graphBounds(layout), limits: orbBounds(layout) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on `shape`
  }, [shape])

  const model = useMemo(() => {
    if (!list || !placed) return undefined
    const people = new Map(list.map((p) => [p.id, p]))
    const scoped = filters.period !== 'tudo' || filters.chatId !== 'todas'
    const nodes: GraphNode[] = placed.drawn.flatMap((id) => {
      const person = people.get(id)
      const pos = placed.layout.get(id)
      if (!person || !pos) return []
      const r = person.isSelf ? USER_RADIUS : radiusFor(person.scoped)
      return [{ person, x: pos.x, y: pos.y, r, baseR: Math.max(pos.r, r), muted: !person.isSelf && scoped && person.scoped === 0 }]
    })
    const byId = new Map(nodes.map((n) => [n.person.id, n]))
    return {
      nodes,
      edges: shareEdges(new Set(byId.keys())),
      byId,
      layout: placed.layout,
      bounds: placed.bounds,
      limits: placed.limits,
      total: list.filter((p) => !p.isSelf).length,
      suggestions: data!.suggestions,
      people,
      mentioned: data!.mentioned,
    }
  }, [list, placed, filters.period, filters.chatId, data])

  return { model, error: q.error }
}
