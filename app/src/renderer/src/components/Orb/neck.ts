export interface Circle {
  x: number
  y: number
  r: number
}

export interface Neck {
  /** closed outline of the liquid neck */
  d: string
  /** the edge facing the light (up on screen), for a specular line */
  edge: string
  /** the opposite edge, for a thin shade line that gives the neck volume */
  shade: string
}

/**
 * Metaball-style liquid neck between two circles. Each side leaves its orb
 * tangent to the surface (so the join reads as one liquid body), pinches to
 * `w` (full width) at the middle of the visible gap, and flares again into
 * the other orb. Handles are clamped to the gap, so long spokes flare only
 * near the orbs and stay a thread in between.
 */
export function neckPath(a: Circle, b: Circle, w: number): Neck {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  const px = -uy
  const py = ux
  const half = w / 2
  const gap = Math.max(8, dist - a.r - b.r)
  // middle of the visible gap, not of the centres: big orbs do not drag the pinch
  const mx = a.x + ux * (a.r + gap / 2)
  const my = a.y + uy * (a.r + gap / 2)
  // long pinch-side handles carry the taper: the neck thins steadily from each foot to the middle
  const hm = gap * 0.36

  /** attachment point, outgoing tangent and handle for one orb on one side */
  const foot = (c: Circle, dir: 1 | -1, side: 1 | -1) => {
    // the foot is a few px wider than the pinch, in absolute px: big orbs do not grow fans
    const s = Math.min(0.7, (half * 3 + 5) / c.r)
    const phi = Math.asin(s)
    const cos = Math.cos(phi)
    const r = c.r * 0.97
    const x = c.x + r * (dir * ux * cos + side * px * s)
    const y = c.y + r * (dir * uy * cos + side * py * s)
    // tangent to the circle, heading across the gap and in toward the axis
    const tx = dir * ux * s - side * px * cos
    const ty = dir * uy * s - side * py * cos
    // the meniscus leaves the orb tangentially; the handle stops short of the pinch's half-width
    // (foot offset - half) / cos, so the two edges never cross and the outline stays one body
    const lateral = r * s
    const h = Math.min(gap * 0.3, (0.9 * (lateral - half)) / Math.max(cos, 0.2))
    return { x, y, cx: x + tx * h, cy: y + ty * h }
  }

  const f = (n: number) => n.toFixed(1)
  const sidePath = (side: 1 | -1) => {
    const p = foot(a, 1, side)
    const q = foot(b, -1, side)
    const nx = mx + px * half * side
    const ny = my + py * half * side
    return {
      start: `${f(p.x)} ${f(p.y)}`,
      end: `${f(q.x)} ${f(q.y)}`,
      // a -> pinch -> b, smooth through the pinch (handles along the axis)
      fwd: `C${f(p.cx)} ${f(p.cy)} ${f(nx - ux * hm)} ${f(ny - uy * hm)} ${f(nx)} ${f(ny)} C${f(nx + ux * hm)} ${f(ny + uy * hm)} ${f(q.cx)} ${f(q.cy)} ${f(q.x)} ${f(q.y)}`,
      back: `C${f(q.cx)} ${f(q.cy)} ${f(nx + ux * hm)} ${f(ny + uy * hm)} ${f(nx)} ${f(ny)} C${f(nx - ux * hm)} ${f(ny - uy * hm)} ${f(p.cx)} ${f(p.cy)} ${f(p.x)} ${f(p.y)}`,
    }
  }
  const s1 = sidePath(1)
  const s2 = sidePath(-1)
  // light comes from above: the side whose normal points up on screen gets the highlight
  const [lit, dark] = py < 0 ? [s1, s2] : [s2, s1]
  return {
    d: `M${s1.start} ${s1.fwd} L${s2.end} ${s2.back} Z`,
    edge: `M${lit.start} ${lit.fwd}`,
    shade: `M${dark.start} ${dark.fwd}`,
  }
}

/** Neck width at the pinch, from shared history (edge weight): weak ties are threads. */
export const neckWidth = (weight: number) => Math.min(10, 2 + Math.sqrt(weight) * 1.5)

/** Body opacity from weight, so weak ties read much lighter than strong ones, not just thinner. */
export const neckAlpha = (weight: number) => Math.min(0.9, 0.26 + Math.sqrt(weight) * 0.16)

/** Re-shape a rendered LiquidNeck in place (rest motion): body, shade and shine, in that order. */
export function reshapeNeck(g: SVGGElement, a: Circle, b: Circle, width: number) {
  const { d, edge, shade } = neckPath(a, b, width)
  const [body, s, shine] = g.querySelectorAll('path')
  body.setAttribute('d', d)
  s.setAttribute('d', shade)
  shine.setAttribute('d', edge)
}
