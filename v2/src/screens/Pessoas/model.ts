import { useMemo } from 'react'
import { data, NOW, USER_ID, type Circle, type Person } from '../../fixtures/index.ts'
import { applyAliases, deriveEdges, personStats, type Edge, type PersonStats } from '../../fixtures/derive.ts'
import { layout, radiusFor, USER_RADIUS } from './graph/layout'

export type Period = 'tudo' | '12m' | '90d'

export interface Filters {
  circle: Circle | 'todos'
  period: Period
  chatId: string | 'todas'
}

export const periodLabels: Record<Period, string> = { tudo: 'Desde 2024', '12m': 'Últimos 12 meses', '90d': 'Últimos 90 dias' }

const sinceFor = (p: Period) => {
  if (p === 'tudo') return undefined
  const d = new Date(NOW)
  d.setDate(d.getDate() - (p === '12m' ? 365 : 90))
  return d.toISOString().slice(0, 19)
}

export interface GraphNode {
  person: Person
  x: number
  y: number
  r: number
  /** radius before filters; the orb renders at this size and scales by r / baseR */
  baseR: number
  stats: PersonStats
  muted: boolean
}

export interface PeopleModel {
  nodes: GraphNode[]
  edges: Edge[]
  byId: Map<string, GraphNode>
  alias: Map<string, string>
  messages: typeof data.messages
  chats: typeof data.chats
}

/** Everything the Pessoas screen draws, derived from messages + filters + resolved merges. */
export function usePeopleModel(filters: Filters, acceptedMerges: string[]): PeopleModel {
  return useMemo(() => {
    const alias = new Map<string, string>()
    for (const m of data.merges) if (acceptedMerges.includes(m.id)) alias.set(m.personIds[1], m.personIds[0])
    const { messages: all, chats } = applyAliases(alias)
    const since = sinceFor(filters.period)
    const scoped = all.filter((m) => (!since || m.at >= since) && (filters.chatId === 'todas' || m.chatId === filters.chatId))
    const chat = chats.find((c) => c.id === filters.chatId)

    const nodes: GraphNode[] = data.people
      .filter((p) => !alias.has(p.id))
      .map((person) => {
        const stats = personStats(person.id, scoped, chats)
        const isUser = person.id === USER_ID
        const pos = layout.get(person.id)!
        const muted =
          !isUser &&
          ((filters.circle !== 'todos' && person.circle !== filters.circle) || (chat && !chat.memberIds.includes(person.id)) || stats.volume === 0)
        const r = isUser ? USER_RADIUS : radiusFor(stats.volume)
        // after a merge the canonical person may outgrow their base size
        return { person, x: pos.x, y: pos.y, r, baseR: Math.max(pos.r, r), stats, muted: Boolean(muted) }
      })
    const byId = new Map(nodes.map((n) => [n.person.id, n]))
    const edges = deriveEdges(scoped, chats).filter((e) => byId.has(e.a) && byId.has(e.b))
    return { nodes, edges, byId, alias, messages: all, chats }
  }, [filters.circle, filters.period, filters.chatId, acceptedMerges])
}
