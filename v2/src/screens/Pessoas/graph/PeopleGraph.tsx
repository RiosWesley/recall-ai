import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { USER_ID, circleLabels } from '../../../fixtures/index.ts'
import { Icon } from '../../../components/Icon/Icon'
import type { GraphNode as GraphNodeModel, PeopleModel } from '../model'
import { GraphBridges } from './GraphBridges'
import { GraphNode } from './GraphNode'
import { usePanZoom } from './usePanZoom'
import { clusterLabels, graphBounds as BOUNDS, layout, orbBounds } from './layout'
import { useNodeDrag } from './useNodeDrag'
import './PeopleGraph.css'

interface Props {
  model: PeopleModel
  selectedId?: string
  mergePairs: { id: string; a: string; b: string }[]
  onSelect: (id: string, orb: Element | null) => void
  /** px covered on the right by the person sheet */
  rightInset: number
}

const YIELD_RANGE = 60

/** Circle labels stay this far inside the visible stage (clear of the 28px left fade). */
const LABEL_EDGE = { x: 76, y: 22 }

/** The people map: liquid bridges, glass orbs, circle labels, pan and zoom. */
export function PeopleGraph({ model, selectedId, mergePairs, onSelect, rightInset }: Props) {
  const [hoverId, setHoverId] = useState<string>()
  const { ref, view, viewRef, animated, dragging, fit, zoomBy, panBy, handlers } = usePanZoom(BOUNDS, 40, rightInset, orbBounds)
  const placedRef = useRef<GraphNodeModel[]>([])
  // a dropped orb never lands on someone: nudge it out of any overlap (label room included)
  const clear = useCallback((id: string, x: number, y: number) => {
    const self = placedRef.current.find((n) => n.person.id === id)
    if (!self) return { x, y }
    for (let pass = 0; pass < 3; pass++) {
      for (const n of placedRef.current) {
        if (n === self) continue
        const dx = x - n.x
        const dy = y - n.y
        const d = Math.hypot(dx, dy) || 1
        const min = self.r + n.r + 44
        if (d < min) {
          x = n.x + (dx / d) * min
          y = n.y + (dy / d) * min
        }
      }
    }
    return { x, y }
  }, [])
  const drag = useNodeDrag(viewRef, layout, BOUNDS, clear)

  // people the user dragged keep their new spot; bridges follow them every frame
  const { nodes, byId } = useMemo(() => {
    const placed = model.nodes.map((n) => {
      const o = drag.offsets[n.person.id]
      return o ? { ...n, x: n.x + o.x, y: n.y + o.y } : n
    })
    return { nodes: placed, byId: new Map(placed.map((n) => [n.person.id, n])) }
  }, [model.nodes, drag.offsets])
  placedRef.current = nodes
  const { edges } = model

  // keep the opened person visible beside the sheet
  useEffect(() => {
    const n = selectedId ? byId.get(selectedId) : undefined
    const el = ref.current
    if (!n || !el) return
    const w = el.clientWidth - rightInset
    const v = viewRef.current
    const sx = v.x + n.x * v.k
    const sy = v.y + n.y * v.k
    // minimal pan: only the distance needed to clear the sheet and edges
    const m = 120
    const h = el.clientHeight
    const dx = sx > w - m ? w - m - sx : sx < m ? m - sx : 0
    const dy = sy > h - m ? h - m - sy : sy < m ? m - sy : 0
    if (dx || dy) panBy(dx, dy)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the selection changes
  }, [selectedId])

  // Surface tension: neighbours of the hovered (or dragged) orb step aside a little, and relax when it settles.
  const yields = useMemo(() => {
    const out = new Map<string, [number, number]>()
    const sourceId = drag.draggingId ?? hoverId
    const h = sourceId ? byId.get(sourceId) : undefined
    if (!h) return out
    for (const n of nodes) {
      if (n === h) continue
      const dx = n.x - h.x
      const dy = n.y - h.y
      const d = Math.hypot(dx, dy) || 1
      const gap = d - n.r - h.r
      if (gap < YIELD_RANGE) {
        const push = (Math.min(YIELD_RANGE * 1.5, YIELD_RANGE - gap) / YIELD_RANGE) * 7
        out.set(n.person.id, [(dx / d) * push, (dy / d) * push])
      }
    }
    return out
  }, [hoverId, drag.draggingId, byId, nodes])

  // Circle names come from the static layout; muted when every member is filtered out.
  const clusters = useMemo(
    () => clusterLabels.map((c) => ({ ...c, muted: model.nodes.every((n) => n.person.circle !== c.circle || n.muted) })),
    [model.nodes],
  )
  // keep each label inside the visible stage (beside the sheet, clear of the edge fade), like map labels;
  // a circle whose centre is out of view hides its name rather than pinning it over someone else's cluster
  const stage = ref.current
  const placeLabel = (c: (typeof clusters)[number]) => {
    if (!stage) return { left: c.x, top: c.y }
    const w = stage.clientWidth - rightInset
    const h = stage.clientHeight
    const ccx = view.x + c.cx * view.k
    const ccy = view.y + c.cy * view.k
    // (the centre must sit well inside: a half-hidden cluster's name would land on its neighbours)
    if (ccx < 120 || ccx > w - 120 || ccy < 0 || ccy > h) return { left: c.x, top: c.y, opacity: 0 }
    const rawX = view.x + c.x * view.k
    const sx = Math.min(w - LABEL_EDGE.x, Math.max(LABEL_EDGE.x, rawX))
    // pushed in from the side, the name would land on the cluster itself: lift it above the highest orb
    const y = sx !== rawX ? c.top : c.y
    const rawY = view.y + y * view.k
    const sy = Math.min(h - LABEL_EDGE.y, Math.max(LABEL_EDGE.y, rawY))
    // pushed up or down it would sit on other people's names: hide it instead
    if (Math.abs(sy - rawY) > 8) return { left: c.x, top: c.y, opacity: 0 }
    return { left: (sx - view.x) / view.k, top: (sy - view.y) / view.k }
  }

  const onHover = useCallback((id: string | undefined) => setHoverId(id), [])
  const { consumeClick } = drag
  const select = useCallback((id: string, orb: Element | null) => {
    if (!consumeClick()) onSelect(id, orb)
  }, [consumeClick, onSelect])
  const focusId = hoverId ?? selectedId
  const worldStyle = {
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
    // labels never shrink below ~80% of their size when zoomed out (e.g. a 1100px window)
    '--ls': Math.min(1.6, Math.max(1, 0.8 / view.k)).toFixed(2),
  } as CSSProperties

  return (
    <div className={`graph ${dragging ? 'is-dragging' : ''} ${animated ? 'is-animated' : ''}`} ref={ref} {...handlers}>
      <div className="graph__world" style={worldStyle}>
        <GraphBridges nodes={byId} edges={edges} focusId={focusId} mergePairs={mergePairs} />
        {clusters.map((c) => (
          <p key={c.circle} className={`graph__cluster ${c.muted ? 'is-muted' : ''}`} style={placeLabel(c)}>
            {circleLabels[c.circle]}
          </p>
        ))}
        {nodes.map((n) => {
          const y = yields.get(n.person.id)
          return (
            <GraphNode
              key={n.person.id}
              node={n}
              isUser={n.person.id === USER_ID}
              selected={n.person.id === selectedId}
              hovered={n.person.id === hoverId}
              yieldX={y?.[0] ?? 0}
              yieldY={y?.[1] ?? 0}
              onSelect={select}
              onHover={onHover}
              dragging={n.person.id === drag.draggingId}
              drag={drag.handlers}
            />
          )
        })}
      </div>
      <div className="graph__zoom" role="group" aria-label="Zoom do mapa">
        <button type="button" onClick={() => zoomBy(1.25)} aria-label="Aproximar">
          <Icon name="plus" size={18} />
        </button>
        <button type="button" onClick={() => zoomBy(0.8)} aria-label="Afastar">
          <Icon name="minus" size={18} />
        </button>
        <button type="button" onClick={() => fit()} aria-label="Ver todos">
          <Icon name="fit" size={18} />
        </button>
      </div>
    </div>
  )
}
