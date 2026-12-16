import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'
import { data, USER_ID, type Circle } from '../../../fixtures/index.ts'
import { deriveEdges, personStats } from '../../../fixtures/derive.ts'
import type { Bounds } from './usePanZoom'

export interface LayoutPoint {
  x: number
  y: number
  /** radius with the full data set; filters scale from this */
  r: number
}

/** Where each circle gathers around you (angle in degrees, distance in world px). */
const anchors: Record<Circle, { angle: number; dist: number }> = {
  casa: { angle: -100, dist: 170 },
  faculdade: { angle: -22, dist: 360 },
  trabalho: { angle: 50, dist: 340 },
  corrida: { angle: 128, dist: 290 },
  familia: { angle: 196, dist: 340 },
}

export const USER_RADIUS = 76

/** Orb radius from message volume: sqrt so one chatty person does not dwarf the rest. */
export const radiusFor = (volume: number) => Math.min(66, 16 + Math.sqrt(volume) * 6.8)

interface SimNode extends SimulationNodeDatum {
  id: string
  r: number
  ax: number
  ay: number
  circle: Circle
}

/**
 * Static layout from the full data set, pre-ticked synchronously so the first
 * paint (and a headless capture) shows the settled graph. Filters never move
 * people, they only resize and mute them, so the map stays learnable.
 */
function computeLayout(): Map<string, LayoutPoint> {
  const edges = deriveEdges(data.messages)
  const sizes = Map.groupBy(data.people, (p) => p.circle)
  const nodes: SimNode[] = data.people.map((p) => {
    const a = anchors[p.circle]
    const rad = (a.angle * Math.PI) / 180
    const isUser = p.id === USER_ID
    const r = isUser ? USER_RADIUS : radiusFor(personStats(p.id, data.messages).volume)
    // dense circles sit further out, where the ring has more room for them
    const dist = a.dist + Math.max(0, (sizes.get(p.circle)?.length ?? 0) - 5) * 8
    const ax = isUser ? 0 : Math.cos(rad) * dist
    const ay = isUser ? 0 : Math.sin(rad) * dist
    return { id: p.id, r, ax, ay, x: ax, y: ay, ...(isUser ? { fx: 0, fy: 0 } : null), circle: p.circle }
  })
  const links = edges
    .filter((e) => e.a !== USER_ID && e.b !== USER_ID)
    .map((e) => ({ source: e.a, target: e.b, weight: e.weight }))
  const sim = forceSimulation(nodes)
    .force('charge', forceManyBody<SimNode>().strength(-260))
    .force('link', forceLink<SimNode, (typeof links)[number]>(links).id((n) => n.id).distance(150).strength((l) => Math.min(0.12, 0.02 * l.weight)))
    // dense circles hold their anchor more loosely so their members can spread
    .force('x', forceX<SimNode>((n) => n.ax).strength((n) => ((sizes.get(n.circle)?.length ?? 0) > 6 ? 0.14 : 0.22)))
    .force('y', forceY<SimNode>((n) => n.ay).strength((n) => ((sizes.get(n.circle)?.length ?? 0) > 6 ? 0.14 : 0.22)))
    // leave room under each orb for its two-line label (labels are wider than small orbs)
    .force('collide', forceCollide<SimNode>((n) => Math.max(n.r + 34, 52)).strength(0.9).iterations(4))
    .stop()
  sim.tick(400)
  return new Map(nodes.map((n) => [n.id, { x: n.x ?? 0, y: n.y ?? 0, r: n.r }]))
}

export const layout = computeLayout()

/** Circle names sit just outside each cluster, on the side away from you. Static, like the layout. */
export const clusterLabels: { circle: Circle; x: number; y: number; /** cluster centre */ cx: number; cy: number; /** above the cluster's highest orb */ top: number }[] = [...Map.groupBy(data.people.filter((p) => p.id !== USER_ID), (p) => p.circle)].map(
  ([circle, people]) => {
    const members = people.map((p) => layout.get(p.id)!)
    const cx = members.reduce((s, n) => s + n.x, 0) / members.length
    const cy = members.reduce((s, n) => s + n.y, 0) / members.length
    const reach = Math.max(...members.map((n) => Math.hypot(n.x - cx, n.y - cy) + n.r))
    const d = Math.hypot(cx, cy) || 1
    // labels below orbs hang ~34px lower, so push further when the cluster sits below you
    const off = reach + 34 + (cy > 0 ? 46 : 0)
    const top = Math.min(...members.map((n) => n.y - n.r)) - 26
    return { circle, x: cx + (cx / d) * off, y: cy + (cy / d) * off, cx, cy, top }
  },
)

/** Everything the map draws (orbs, their labels, circle names), for fit and pan limits. */
export const graphBounds: Bounds = (() => {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const n of layout.values()) {
    b.minX = Math.min(b.minX, n.x - n.r - 50)
    b.maxX = Math.max(b.maxX, n.x + n.r + 50)
    b.minY = Math.min(b.minY, n.y - n.r - 40)
    b.maxY = Math.max(b.maxY, n.y + n.r + 48)
  }
  for (const c of clusterLabels) {
    b.minX = Math.min(b.minX, c.x - 50)
    b.maxX = Math.max(b.maxX, c.x + 50)
    b.minY = Math.min(b.minY, c.y - 16)
    b.maxY = Math.max(b.maxY, c.y + 16)
  }
  return b
})()

/** Orb extents only (no label padding): pan limits use these so some people always stay in view. */
export const orbBounds: Bounds = (() => {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const n of layout.values()) {
    b.minX = Math.min(b.minX, n.x - n.r)
    b.maxX = Math.max(b.maxX, n.x + n.r)
    b.minY = Math.min(b.minY, n.y - n.r)
    b.maxY = Math.max(b.maxY, n.y + n.r)
  }
  return b
})()
