import type { Ref } from 'react'
import { tone, type Family } from './families'
import { neckPath, type Circle } from './neck'
import './LiquidNeck.css'

interface Props {
  /** unique within the page: names the gradients */
  id: string
  a: Circle
  b: Circle
  fa: Family
  fb: Family
  /** pinch width */
  width: number
  /** body opacity at the feet */
  alpha: number
  className?: string
  /** the group whose three paths (body, shade, shine) a caller may re-shape per frame with `neckPath` */
  groupRef?: Ref<SVGGElement>
}

/**
 * One liquid neck between two orbs, for SVG layers drawn under them. The body
 * carries each orb's family soft tone, thinning to a paler middle; a darker
 * family line along the lower edge gives it volume and a white line along the
 * upper edge catches the light. Static paths and gradients only: no SVG filters.
 */
export function LiquidNeck({ id, a, b, fa, fb, width, alpha, className = '', groupRef }: Props) {
  const { d, edge, shade } = neckPath(a, b, width)
  const axis = { gradientUnits: 'userSpaceOnUse', x1: a.x, y1: a.y, x2: b.x, y2: b.y } as const
  return (
    <g className={`neck ${className}`} ref={groupRef}>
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
      <path d={shade} className="neck__shade" stroke={`url(#${id}-s)`} />
      <path d={edge} className="neck__shine" strokeOpacity={0.35 + alpha * 0.6} />
    </g>
  )
}
