import { forwardRef, type CSSProperties, type ReactNode } from 'react'
import { usePointerSpring } from './usePointerSpring'
import { bucket, useGloss, useShell } from './sprite'
import { Layer } from './Layer'
import { OrbPixels } from './context'
import './Orb.css'

export interface OrbProps {
  /** diameter in px, 28 to 320 (8-20 allowed for indicators) */
  size: number
  /** content seen through the glass; SignatureFill (pre-refracted silk) or any square-filling node */
  children?: ReactNode
  /** 0..1 strength of the window reflections (default 1) */
  highlight?: number
  /** clear = lighter glass for empty or white beads, rich = full content (default) */
  intensity?: 'clear' | 'rich'
  /** tint of the glass and of the light it throws on the canvas (use a family soft tone) */
  glow?: string
  /** SVG lens distortion for non-silk children (photos). Costly: hero (>=120px) or selected orbs only. */
  lens?: boolean
  /** hover swell + press feedback; wrap in a button for semantics */
  interactive?: boolean
  /** reflections follow the pointer (spring-smoothed). Hero/selected orb only. */
  tracking?: boolean
  className?: string
  style?: CSSProperties
}

export const Orb = forwardRef<HTMLSpanElement, OrbProps>(function Orb(
  { size, children, highlight = 1, intensity = 'rich', glow = 'var(--fam-noir-2)', lens = size >= 120, interactive = false, tracking = false, className = '', style },
  ref,
) {
  const track = usePointerSpring(tracking)
  const px = bucket(size)
  const shell = useShell(glow, intensity === 'clear', px)
  const gloss = useGloss(px)
  const vars = { '--s': `${size}px`, '--hl': highlight, '--glow': glow, ...style } as CSSProperties
  const cls = ['orb', interactive && 'orb--interactive', tracking && 'orb--tracking', className].filter(Boolean).join(' ')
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
        <span className={lens ? 'orb__content orb__content--lens' : 'orb__content'}>
          <OrbPixels.Provider value={px}>{children}</OrbPixels.Provider>
        </span>
        <Layer className="orb__shell" src={shell} />
        <Layer className="orb__gloss" src={gloss} />
      </span>
    </span>
  )
})
