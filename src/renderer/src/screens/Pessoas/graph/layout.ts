import type { Bounds } from './usePanZoom'

export interface LayoutPoint {
  x: number
  y: number
  /** radius with all of time; filters scale from this */
  r: number
}

export const USER_RADIUS = 76

/** Orb radius from messages written: sqrt so one chatty person does not dwarf the rest. */
export const radiusFor = (volume: number) => Math.min(66, 16 + Math.sqrt(volume) * 1.6)

/**
 * You in the middle, everyone else on a golden-angle spiral, the most present nearest,
 * then nudged apart until no two orbs (and their labels) overlap. Deterministic, and
 * computed from all-time counts only, so filters resize and mute people but never move them.
 */
export function computeLayout(people: { id: string; volume: number; isUser: boolean }[]): Map<string, LayoutPoint> {
  const others = people.filter((p) => !p.isUser)
  const pts = others.map((p, i) => {
    const angle = i * 2.39996
    const dist = USER_RADIUS + 110 + 62 * Math.sqrt(i)
    return { id: p.id, x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, r: radiusFor(p.volume) }
  })
  const user = people.find((p) => p.isUser)
  const fixed = user ? [{ id: user.id, x: 0, y: 0, r: USER_RADIUS }] : []
  // ponytail: O(n²) relaxation, fine for the ~80 orbs the map draws
  for (let pass = 0; pass < 80; pass++) {
    let moved = false
    for (const a of pts) {
      for (const b of [...fixed, ...pts]) {
        if (a === b) continue
        const dx = a.x - b.x
        const dy = a.y - b.y
        const d = Math.hypot(dx, dy) || 1
        // room under each orb for its two-line label
        const min = Math.max(a.r + 34, 52) + Math.max(b.r + 34, 52) - 20
        if (d >= min) continue
        const push = fixed.includes(b as (typeof fixed)[number]) ? min - d : (min - d) / 2
        a.x += (dx / d) * push
        a.y += (dy / d) * push
        moved = true
      }
    }
    if (!moved) break
  }
  return new Map([...fixed, ...pts].map((p) => [p.id, { x: p.x, y: p.y, r: p.r }]))
}

const boundsOf = (layout: Map<string, LayoutPoint>, pad: (n: LayoutPoint) => [number, number, number]): Bounds => {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const n of layout.values()) {
    const [side, top, bottom] = pad(n)
    b.minX = Math.min(b.minX, n.x - n.r - side)
    b.maxX = Math.max(b.maxX, n.x + n.r + side)
    b.minY = Math.min(b.minY, n.y - n.r - top)
    b.maxY = Math.max(b.maxY, n.y + n.r + bottom)
  }
  return layout.size ? b : { minX: -200, minY: -200, maxX: 200, maxY: 200 }
}

/** Everything the map draws (orbs and their labels), for fit and drag limits. */
export const graphBounds = (layout: Map<string, LayoutPoint>) => boundsOf(layout, () => [50, 40, 48])

/** Orb extents only: pan limits use these so some people always stay in view. */
export const orbBounds = (layout: Map<string, LayoutPoint>) => boundsOf(layout, () => [0, 0, 0])
