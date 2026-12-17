import { useEffect, type RefObject } from 'react'
import { reshapeNeck } from '../../components/Orb/neck'
import { BOX, joinWidth, slots } from './clusterLayout'
import { useReducedMotion } from '../../lib/appearance'

/**
 * Rest-state life for the memory cluster: each orb drifts a few units on its own
 * slow figure (its shadow follows, necks stretch with it). The pointer changes nothing:
 * the glass looks the same wherever it is. Writes transforms and SVG paths straight to
 * the DOM, one rAF loop, no React renders. rAF does not run in a hidden tab, so the
 * loop pauses there by itself. Reduced motion: nothing moves.
 */
export function useClusterLife(box: RefObject<HTMLElement | null>, pairs: [number, number][]) {
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = box.current
    if (!el || reduce) return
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
    let frame = 0
    const step = (now: number) => {
      const scale = el.clientWidth / BOX.w
      const at = drifts.map((node, i) => {
        const f = figure[i]
        const s = slots[i]
        const dx = f.amp * Math.sin(now * f.wx + f.phase)
        const dy = f.amp * Math.sin(now * f.wy + f.phase * 1.7)
        node.style.transform = `translate(${(dx * scale).toFixed(2)}px, ${(dy * scale).toFixed(2)}px)`
        floors[i]?.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`)
        return { x: s.x + dx, y: s.y + dy, r: s.d / 2 }
      })
      pairs.forEach(([a, b], n) => {
        const g = necks[n]
        if (g) reshapeNeck(g, at[a], at[b], joinWidth(slots[a], slots[b]))
      })
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [box, pairs, reduce])
}
