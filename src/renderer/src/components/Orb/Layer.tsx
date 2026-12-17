import { useEffect, useRef, useState } from 'react'
import { reducedMotion } from '../../lib/appearance'

/**
 * One image layer of an orb. Shown at once when it is already rendered; when it
 * arrives after mount (first sight only) it fades in. WAAPI rather than a class,
 * so a cloned orb (lib/flip.ts) never replays the fade. With reduced motion it just appears.
 */
export function Layer({ src, className }: { src?: string; className: string }) {
  const ref = useRef<HTMLImageElement>(null)
  const [late] = useState(!src)
  const shown = Boolean(src)
  useEffect(() => {
    if (late && shown && !reducedMotion()) ref.current?.animate([{ opacity: 0 }, {}], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }, [late, shown])
  if (!src) return null
  return <img ref={ref} className={className} src={src} alt="" draggable={false} />
}
