import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'
import { circleLabels, data, type Person } from '../../fixtures/index.ts'
import { deriveEdges } from '../../fixtures/derive'

/** The field is laid out in a 640×420 box (orbs and necks share these units) and scales with its column. */
export const FIELD = { w: 640, h: 420 }

// circles sit where the graph puts them, roughly: family left, college right, work and running below
const home: Record<string, [number, number]> = {
  familia: [150, 170],
  casa: [330, 105],
  faculdade: [500, 165],
  trabalho: [430, 330],
  corrida: [200, 330],
}

export interface FieldNode extends SimulationNodeDatum {
  person: Person
  r: number
  x: number
  y: number
}

const people = data.people.filter((p) => !p.isUser)
const sent = new Map<string, number>()
for (const m of data.messages) sent.set(m.senderId, (sent.get(m.senderId) ?? 0) + 1)
const most = Math.max(...people.map((p) => sent.get(p.id) ?? 0))

/** Everyone you talk to, sized by how much they wrote, clumped by circle. Computed once. */
export const fieldNodes: FieldNode[] = (() => {
  // a small fixed spiral around each home, so the same archive always settles the same way
  const nodes = people.map((person, i) => {
    const [x, y] = home[person.circle]
    return { person, r: 15 + 37 * Math.sqrt((sent.get(person.id) ?? 0) / most), x: x + Math.cos(i * 2.4) * i, y: y + Math.sin(i * 2.4) * i }
  })
  const sim = forceSimulation<FieldNode>(nodes)
    .force('x', forceX<FieldNode>((n) => home[n.person.circle][0]).strength(0.14))
    .force('y', forceY<FieldNode>((n) => home[n.person.circle][1]).strength(0.14))
    .force('collide', forceCollide<FieldNode>((n) => n.r + 11).iterations(3))
    .stop()
  sim.tick(260)
  // order by circle so tab order walks one colour family at a time
  const order = Object.keys(circleLabels)
  return nodes.sort((a, b) => order.indexOf(a.person.circle) - order.indexOf(b.person.circle))
})()

/** Liquid only where two people already talk (shared chats or replies) and their orbs nearly touch. */
export const fieldNecks = (() => {
  const at = new Map(fieldNodes.map((n) => [n.person.id, n]))
  return deriveEdges(data.messages)
    .map((e) => ({ e, a: at.get(e.a), b: at.get(e.b) }))
    .filter((x): x is { e: typeof x.e; a: FieldNode; b: FieldNode } => Boolean(x.a && x.b))
    .filter(({ a, b }) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r < 26)
})()
