import { memo } from 'react'
import { USER_ID } from '../../../fixtures/index.ts'
import type { Edge } from '../../../fixtures/derive.ts'
import { familyOf } from '../../../components/PersonOrb/PersonOrb'
import { LiquidNeck } from '../../../components/Orb/LiquidNeck'
import { neckAlpha, neckPath, neckWidth } from '../../../components/Orb/neck'
import type { GraphNode } from '../model'
import './GraphBridges.css'

interface Props {
  nodes: Map<string, GraphNode>
  edges: Edge[]
  /** person whose bridges are emphasised (hovered or selected) */
  focusId?: string
  /** pending merge pairs drawn as dashed "same person?" bridges */
  mergePairs: { id: string; a: string; b: string }[]
}

/** One bridge: a liquid neck sized and weighted by how much the two people share. */
function Bridge({ edge: e, a, b, state }: { edge: Edge; a: GraphNode; b: GraphNode; state: string }) {
  const spoke = e.a === USER_ID || e.b === USER_ID
  return (
    <LiquidNeck
      id={`br-${e.a}-${e.b}`}
      a={a}
      b={b}
      fa={familyOf(e.a)}
      fb={familyOf(e.b)}
      width={neckWidth(e.weight)}
      alpha={neckAlpha(e.weight)}
      className={`bridge ${state} ${spoke ? 'bridge--spoke' : ''}`}
    />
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
