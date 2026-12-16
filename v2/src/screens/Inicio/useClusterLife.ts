import { useEffect, type RefObject } from 'react'
import { reshapeNeck } from '../../components/Orb/neck'
import { BOX, joinWidth, slots } from './clusterLayout'

/**
 * Rest-state life for the memory cluster: each orb drifts a few units on its own
 * slow figure (its shadow follows, necks stretch with it), and the light and the
 * nearer orbs lean toward the pointer on a critically damped spring. Writes transforms, SVG
 * paths and two custom properties straight to the DOM, one rAF loop, no React
 * renders, so input is never waited on. rAF does not run in a hidden tab, so the
 * loop pauses there by itself. Reduced motion: nothing moves.
 */
export function useClusterLife(box: RefObject<HTMLElement | null>, pairs: [number, number][]) {
  useEffect(() => {
    const el = box.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const drifts = [...el.querySelectorAll<HTMLElement>('[data-drift]')]
    const necks = pairs.map(([a, b]) => el.querySelector<SVGGElement>(`[data-join="${a}-${b}"]`))
    const floors = [...el.querySelectorAll<SVGGElement>('[data-floor]')]
    // each orb its own slow Lissajous: 7-13s periods, 2.5-5 units, never in step with its neighbours
    const figure = drifts.map((_, i) => ({
      amp: 2.5 + ((i * 7) % 5) * 0.6,
      wx: (Math.PI * 2) / (7000 + ((i * 2741) % 6000)),
      wy: (Math.PI * 2) / (8000 + ((i * 1913) % 5000)),
      phase: i * 2.1,
    }))
    const light = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 }
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      light.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2))
      light.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))
    }
    const onLeave = () => {
      light.tx = light.ty = 0
    }
    document.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)

    let frame = 0
    let lastLight = ['', '']
    const step = (now: number) => {
      const k = 0.05
      const d = 2 * Math.sqrt(k)
      light.vx += (light.tx - light.x) * k - light.vx * d
      light.vy += (light.ty - light.y) * k - light.vy * d
      light.x += light.vx
      light.y += light.vy
      const scale = el.clientWidth / BOX.w
      const at = drifts.map((node, i) => {
        const f = figure[i]
        const s = slots[i]
        // nearer (bigger) orbs lean further toward the pointer: depth by parallax
        const lean = (s.d / slots[0].d) * 9
        const dx = f.amp * Math.sin(now * f.wx + f.phase) + light.x * lean
        const dy = f.amp * Math.sin(now * f.wy + f.phase * 1.7) + light.y * lean * 0.7
        node.style.transform = `translate(${(dx * scale).toFixed(2)}px, ${(dy * scale).toFixed(2)}px)`
        floors[i]?.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`)
        return { x: s.x + dx, y: s.y + dy, r: s.d / 2 }
      })
      pairs.forEach(([a, b], n) => {
        const g = necks[n]
        if (g) reshapeNeck(g, at[a], at[b], joinWidth(slots[a], slots[b]))
      })
      const lx = light.x.toFixed(3)
      const ly = light.y.toFixed(3)
      // the light is a parent variable read by nine glosses: skip the style write once it has settled
      if (lx !== lastLight[0] || ly !== lastLight[1]) {
        el.style.setProperty('--lx', lx)
        el.style.setProperty('--ly', ly)
        lastLight = [lx, ly]
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [box, pairs])
}
