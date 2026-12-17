// The colour of an orb drawn out as one strand of liquid and poured into another orb (graph -> person
// sheet, and back when the sheet closes). The strand is a single SVG curve: a thick head that thins
// into a long tail, travelling along the path by stroke-dashoffset only.

const NS = 'http://www.w3.org/2000/svg'
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const centre = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

/** How long the strand takes to cross, for callers that time something else to it. */
export const SIPHON_MS = 760
const EASE = 'cubic-bezier(0.62, 0, 0.24, 1)'

/** The comet: [width as a share of the head, length as a share of the path]. Wide and short in front, thin and long behind. */
const LAYERS: [number, number][] = [
  [0.14, 0.62],
  [0.3, 0.46],
  [0.52, 0.32],
  [0.78, 0.2],
  [1, 0.1],
]

let serial = 0

/**
 * Pours colour from `from` to `to`. `tones` are the liquid's light, body and deep colours.
 * Returns one animation that ends when the tail has landed (the layer removes itself).
 * Reduced motion: nothing travels; the returned animation is a short empty wait.
 */
export function siphon(from: DOMRect, to: DOMRect, tones: [string, string, string], duration = SIPHON_MS): Animation {
  const svg = document.createElementNS(NS, 'svg')
  Object.assign(svg.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '100', pointerEvents: 'none', overflow: 'visible' })
  svg.setAttribute('aria-hidden', 'true')
  document.body.append(svg)
  const done = () => svg.remove()
  if (reduced()) {
    const wait = svg.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 150 })
    wait.finished.then(done, done)
    return wait
  }

  const a = centre(from)
  const b = centre(to)
  const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1
  // one gentle arc, always bowing towards the top of the window
  let nx = -(b.y - a.y) / dist
  let ny = (b.x - a.x) / dist
  if (ny > 0) [nx, ny] = [-nx, -ny]
  const lift = Math.min(140, dist * 0.24)
  const c = { x: (a.x + b.x) / 2 + nx * lift, y: (a.y + b.y) / 2 + ny * lift }
  // the strand leaves through the rim of one orb and enters through the rim of the other: drawn over
  // the glass it would read as a stick laid on top, not as liquid passing between two vessels
  const rim = (o: { x: number; y: number }, r: number) => {
    const len = Math.hypot(c.x - o.x, c.y - o.y) || 1
    return { x: o.x + ((c.x - o.x) / len) * r * 0.86, y: o.y + ((c.y - o.y) / len) * r * 0.86 }
  }
  const p0 = rim(a, from.width / 2)
  const p1 = rim(b, to.width / 2)
  const d = `M ${p0.x} ${p0.y} Q ${c.x} ${c.y} ${p1.x} ${p1.y}`

  const id = `siphon-${serial++}`
  // the body colour leads; the deep tone only warms the two ends
  const mix = `color-mix(in oklab, ${tones[1]} 62%, ${tones[2]})`
  svg.innerHTML =
    `<defs>` +
    `<linearGradient id="${id}-g" gradientUnits="userSpaceOnUse" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}">` +
    `<stop offset="0" stop-color="${mix}"/><stop offset="0.5" stop-color="${tones[1]}"/><stop offset="1" stop-color="${mix}"/>` +
    `</linearGradient>` +
    `<filter id="${id}-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.6"/></filter>` +
    `<filter id="${id}-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>` +
    `</defs>`

  const head = Math.max(12, Math.min(34, Math.min(from.width, to.width) * 0.26))
  const probe = document.createElementNS(NS, 'path')
  probe.setAttribute('d', d)
  svg.append(probe)
  const length = probe.getTotalLength()
  probe.remove()
  const longest = Math.max(...LAYERS.map(([, l]) => l)) * length

  const stroke = (width: number, seg: number, paint: string, opacity: number, filter?: string) => {
    const p = document.createElementNS(NS, 'path')
    p.setAttribute('d', d)
    p.setAttribute('fill', 'none')
    p.setAttribute('stroke', paint)
    p.setAttribute('stroke-width', String(width))
    p.setAttribute('stroke-linecap', 'round')
    p.setAttribute('opacity', String(opacity))
    if (filter) p.setAttribute('filter', `url(#${filter})`)
    // one dash of `seg`, then a gap longer than the whole trip: the dash is the liquid
    p.style.strokeDasharray = `${seg} ${length + longest + seg}`
    svg.append(p)
    // the front of every layer is at the same point: it leaves the source and runs past the target until the tail is in
    return p.animate([{ strokeDashoffset: seg }, { strokeDashoffset: seg - (length + longest) }], { duration, easing: EASE, fill: 'both' })
  }

  // a soft coloured halo under the strand, the tapering body, then a thin light line riding the head
  stroke(head * 2.2, length * 0.3, tones[1], 0.35, `${id}-glow`)
  let last: Animation | undefined
  for (const [w, l] of LAYERS) last = stroke(head * w, length * l, `url(#${id}-g)`, 1, `${id}-soft`)
  stroke(Math.max(1.5, head * 0.16), length * 0.16, tones[0], 0.85)

  // the dash runs on past the end of the path, so the liquid simply empties into the rim; a short fade
  // covers the last thread of the tail
  svg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration, fill: 'both' })
  last!.finished.then(done, done)
  return last!
}

const EMPTY = 'saturate(0.04) brightness(1.04)'
const FULL = 'saturate(1) brightness(1)'

/**
 * The receiving orb fills with colour as the strand lands, with one soft swell; the giving one drains
 * as the strand leaves. Filter and scale only. `hold` keeps the last frame until the caller cancels it.
 */
export function tint(el: Element, direction: 'fill' | 'drain', duration = SIPHON_MS, hold = direction === 'drain'): Animation {
  if (reduced()) return el.animate(direction === 'fill' ? [{ filter: EMPTY }, { filter: FULL }] : [{ filter: FULL }, { filter: EMPTY }], { duration: 150, fill: hold ? 'forwards' : 'none' })
  const frames =
    direction === 'fill'
      ? [
          { filter: EMPTY, transform: 'scale(1)' },
          { filter: EMPTY, transform: 'scale(1)', offset: 0.45 },
          { filter: FULL, transform: 'scale(1.06)', offset: 0.8 },
          { filter: FULL, transform: 'scale(1)' },
        ]
      : [
          { filter: FULL, transform: 'scale(1)' },
          { filter: FULL, transform: 'scale(0.96)', offset: 0.2 },
          { filter: EMPTY, transform: 'scale(1)', offset: 0.6 },
          { filter: EMPTY, transform: 'scale(1)' },
        ]
  return el.animate(frames, { duration, easing: 'ease-out', fill: hold ? 'forwards' : 'none' })
}
