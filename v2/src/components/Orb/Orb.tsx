import { forwardRef, type CSSProperties, type ReactNode } from 'react'
import { usePointerSpring } from './usePointerSpring'
import './Orb.css'

export interface OrbProps {
  /** diameter in px, 28 to 320 (8-20 allowed for indicators) */
  size: number
  /** refracted content; any square-filling node (SignatureFill, img, div) */
  children?: ReactNode
  /** 0..1 strength of the specular highlight (default 1) */
  highlight?: number
  /** clear = more see-through glass, rich = full content (default) */
  intensity?: 'clear' | 'rich'
  /** colour of the light the orb throws on the canvas (use a family soft tone) */
  glow?: string
  /** true SVG lens distortion. Costly: hero (>=120px) or selected orbs only. */
  lens?: boolean
  /** hover swell + press feedback; wrap in a button for semantics */
  interactive?: boolean
  /** highlight and lens follow the pointer (spring-smoothed). Hero/selected orb only. */
  tracking?: boolean
  className?: string
  style?: CSSProperties
}

export const Orb = forwardRef<HTMLSpanElement, OrbProps>(function Orb(
  { size, children, highlight = 1, intensity = 'rich', glow, lens = size >= 120, interactive = false, tracking = false, className = '', style },
  ref,
) {
  const track = usePointerSpring(tracking)
  const vars = {
    '--s': `${size}px`,
    '--hl': highlight,
    ...(glow ? { '--glow': glow } : null),
    ...style,
  } as CSSProperties
  const cls = [
    'orb',
    `orb--${intensity}`,
    interactive && 'orb--interactive',
    tracking && 'orb--tracking',
    size < 48 && 'orb--small',
    size >= 120 && 'orb--large',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <span
      ref={(el) => {
        track.ref(el)
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      className={cls}
      style={vars}
      aria-hidden
      onPointerMove={track.onPointerMove}
      onPointerLeave={track.onPointerLeave}
    >
      <span className="orb__shadow" />
      <span className="orb__body">
        <span className={lens ? 'orb__content orb__content--lens' : 'orb__content'}>{children}</span>
        <span className="orb__fresnel" />
        <span className="orb__bounce" />
        <span className="orb__spec" />
        <span className="orb__glint" />
      </span>
    </span>
  )
})
