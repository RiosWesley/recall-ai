import { memo } from 'react'
import { USER_ID } from '../../../fixtures/index.ts'
import type { Edge } from '../../../fixtures/derive.ts'
import { tone } from '../../../components/Orb/families'
import { familyOf } from '../../../components/PersonOrb/PersonOrb'
import type { GraphNode } from '../model'
import { neckAlpha, neckPath, neckWidth } from './neck'
import './GraphBridges.css'

interface Props {
  nodes: Map<string, GraphNode>
  edges: Edge[]
  /** person whose bridges are emphasised (hovered or selected) */
  focusId?: string
  /** pending merge pairs drawn as dashed "same person?" bridges */
  mergePairs: { id: string; a: string; b: string }[]
}

/**
 * One liquid bridge: the body carries each orb's family soft tone, thinning to
 * a paler middle; a darker family line along the lower edge gives it volume and
 * a white line along the upper edge catches the light. Static paths and
 * gradients only: no SVG filters, so pan and zoom cost nothing extra.
 */
function Bridge({ edge: e, a, b, state }: { edge: Edge; a: GraphNode; b: GraphNode; state: string }) {
  const id = `br-${e.a}-${e.b}`
  const fa = familyOf(e.a)
  const fb = familyOf(e.b)
  const alpha = neckAlpha(e.weight)
  const { d, edge, shade } = neckPath(a, b, neckWidth(e.weight))
  const spoke = e.a === USER_ID || e.b === USER_ID
  const axis = { gradientUnits: 'userSpaceOnUse', x1: a.x, y1: a.y, x2: b.x, y2: b.y } as const
  return (
    <g className={`bridge ${state} ${spoke ? 'bridge--spoke' : ''}`}>
      <defs>
        <linearGradient id={id} {...axis}>
          <stop offset="0.1" style={{ stopColor: tone(fa, 2) }} stopOpacity={alpha} />
          <stop offset="0.5" style={{ stopColor: tone(fa, 2) }} stopOpacity={alpha * 0.62} />
          <stop offset="0.5" style={{ stopColor: tone(fb, 2) }} stopOpacity={alpha * 0.62} />
          <stop offset="0.9" style={{ stopColor: tone(fb, 2) }} stopOpacity={alpha} />
        </linearGradient>
        <linearGradient id={`${id}-s`} {...axis}>
          <stop offset="0.1" style={{ stopColor: tone(fa, 3) }} stopOpacity={alpha * 0.7} />
          <stop offset="0.5" style={{ stopColor: tone(fa, 3) }} stopOpacity={alpha * 0.35} />
          <stop offset="0.5" style={{ stopColor: tone(fb, 3) }} stopOpacity={alpha * 0.35} />
          <stop offset="0.9" style={{ stopColor: tone(fb, 3) }} stopOpacity={alpha * 0.7} />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id})`} />
      <path d={shade} className="bridge__shade" stroke={`url(#${id}-s)`} />
      <path d={edge} className="bridge__shine" strokeOpacity={0.35 + alpha * 0.6} />
    </g>
  )
}

/** All liquid bridges in one SVG layer under the orbs. */
export const GraphBridges = memo(function GraphBridges({ nodes, edges, focusId, mergePairs }: Props) {
  // Every tie to you, plus peers who really talk (weight >= 4); weaker peer ties appear on hover/selection.
  const visible = edges.filter((e) => e.a === USER_ID || e.b === USER_ID || e.weight >= 4 || (focusId && (e.a === focusId || e.b === focusId)))
  return (
    <svg className="bridges" aria-hidden>
      {visible.map((e) => {
        const a = nodes.get(e.a)!
        const b = nodes.get(e.b)!
        const touches = focusId && (e.a === focusId || e.b === focusId)
        const state = a.muted || b.muted ? 'is-muted' : focusId ? (touches ? 'is-focus' : 'is-dim') : ''
        return <Bridge key={e.a + e.b} edge={e} a={a} b={b} state={state} />
      })}
      {mergePairs.map(({ id, a: aId, b: bId }) => {
        const a = nodes.get(aId)
        const b = nodes.get(bId)
        if (!a || !b) return null
        return <path key={id} d={neckPath(a, b, 8).d} className="bridge-merge" />
      })}
    </svg>
  )
})
