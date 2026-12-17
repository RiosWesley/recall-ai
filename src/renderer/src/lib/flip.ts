// Shared-element morphs with the Web Animations API: compositor-only
// (transform/opacity), and reversible mid-flight with animation.reverse().
// Use for "this thing becomes that thing" moments (graph orb -> person header).

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)'

function delta(from: DOMRect, to: DOMRect) {
  return {
    dx: from.left + from.width / 2 - (to.left + to.width / 2),
    dy: from.top + from.height / 2 - (to.top + to.height / 2),
    s: from.width / to.width,
  }
}

/**
 * Shared-element flight: a fixed-position clone of `el` travels from `from` to
 * `to` above every surface (so no overflow clip can hide it) while `el` stays
 * hidden. `reverse()` the returned animation to send it back mid-flight.
 * Enter ~350ms, exit ~250ms. Reduced motion: the clone just fades in place.
 */
export function flight(el: HTMLElement, from: DOMRect, to: DOMRect, duration = 350, easing = EASE_IN_OUT): Animation {
  // the clone keeps the element's own box (its layers are sized from it); only the transform travels
  const base = el.getBoundingClientRect()
  const clone = el.cloneNode(true) as HTMLElement
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${base.left}px`,
    top: `${base.top}px`,
    width: `${base.width}px`,
    height: `${base.height}px`,
    margin: '0',
    zIndex: '100',
    pointerEvents: 'none',
  })
  clone.setAttribute('aria-hidden', 'true')
  document.body.append(clone)
  el.style.visibility = 'hidden'
  const at = (r: DOMRect) => {
    const { dx, dy, s } = delta(r, base)
    return `translate(${dx}px, ${dy}px) scale(${s})`
  }
  const anim = reduced()
    ? clone.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: 'both' })
    : clone.animate([{ transform: at(from) }, { transform: at(to) }], { duration, easing, fill: 'both' })
  const cleanup = () => {
    clone.remove()
    el.style.visibility = ''
  }
  anim.finished.then(cleanup, cleanup)
  return anim
}

/** Panel enter/exit: slide a few px + fade. Never from scale(0), exit quicker. */
export function panelIn(el: Element): Animation {
  const move = reduced() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }]
  return el.animate(move, { duration: 250, easing: EASE_OUT })
}

export function panelOut(el: Element): Animation {
  const move = reduced() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(16px)' }]
  return el.animate(move, { duration: 180, easing: EASE_OUT, fill: 'forwards' })
}

/** Rect captured at the moment of a click, consumed by the next screen that morphs from it. */
let pendingOrigin: { key: string; rect: DOMRect } | null = null
export const setMorphOrigin = (key: string, el: Element | null) => {
  pendingOrigin = el ? { key, rect: el.getBoundingClientRect() } : null
}
export const takeMorphOrigin = (key: string): DOMRect | null => {
  const o = pendingOrigin?.key === key ? pendingOrigin.rect : null
  pendingOrigin = null
  return o
}
