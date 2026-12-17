import { useRef, useState, type CSSProperties } from 'react'
import { Orb } from './Orb'
import { tone, type Family } from './families'
import { useSlosh } from './useSlosh'
import { useAppearance } from '../../lib/appearance'
import './LiquidOrb.css'

interface Props {
  size: number
  /** 0..1 */
  level: number
  family: Family
  /** waves roll only while work is actually happening */
  running?: boolean
  tracking?: boolean
  /** fill from empty on every mount, not only the first time this family is seen: the fill is the message */
  pour?: boolean
  /** e.g. a fluid `--s`; `size` still picks the image resolution */
  style?: CSSProperties
  /** a person's photo seen through the liquid (recall-photo://); a missing or broken one leaves the plain glass */
  photo?: string | null
}

// four periods across 400 units, so sliding the layer by half its width loops seamlessly
const wave = (amp: number) => {
  let d = `M0 ${amp}`
  for (let x = 0; x < 400; x += 50) d += ` Q${x + 25} ${x % 100 === 0 ? 0 : amp * 2} ${x + 50} ${amp}`
  return `${d} V400 H0 Z`
}
const FRONT = wave(14)
const BACK = wave(20)
const SURFACE = FRONT.split(' V')[0]
/** the pour plays once per family per session; returning to a screen finds the glass already filled */
const poured = new Set<string>()

/**
 * A glass orb holding a liquid of one family: the level is a transform, the two
 * wave layers roll by transform while `running`, and moving the pointer across
 * it sloshes the surface on an underdamped spring. Plain content (no lens
 * filter), so the moving liquid never re-runs a displacement every frame.
 */
export function LiquidOrb({ size, level, family, running = false, tracking = false, pour = false, style, photo }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  const { fotos } = useAppearance()
  const face = fotos && photo && photo !== failed ? photo : null
  const tilt = useRef<HTMLSpanElement>(null)
  const slosh = useSlosh(tilt)
  const id = `lq-${family}`
  const [settled] = useState(() => !pour && (poured.has(family) || !poured.add(family)))
  const vars = {
    '--lq': Math.max(0, Math.min(1, level)),
    '--lq-1': tone(family, 1),
    '--lq-2': tone(family, 2),
  } as CSSProperties
  return (
    <span className="lq-host" onPointerMove={slosh}>
      <Orb size={size} glow={tone(family, 2)} tracking={tracking} lens={false} style={style}>
        <span className={`lq ${running ? 'is-running' : ''} ${settled ? 'is-settled' : ''} ${face ? 'has-photo' : ''}`} style={vars}>
          {face && <img className="lq__photo" src={face} alt="" draggable={false} onError={() => setFailed(face)} />}
          <span className="lq__tilt" ref={tilt}>
            <span className="lq__rise">
              <svg className="lq__wave lq__wave--back" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden>
                <path d={BACK} style={{ fill: tone(family, 2) }} />
              </svg>
              <svg className="lq__wave lq__wave--front" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden>
                <defs>
                  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" style={{ stopColor: tone(family, 1) }} />
                    <stop offset="0.035" style={{ stopColor: tone(family, 2) }} />
                    <stop offset="0.32" style={{ stopColor: tone(family, 3) }} />
                    <stop offset="0.8" style={{ stopColor: tone(family, 4) }} />
                  </linearGradient>
                </defs>
                <path d={FRONT} fill={`url(#${id})`} />
                <path d={SURFACE} className="lq__meniscus" vectorEffect="non-scaling-stroke" />
                <path d={SURFACE} className="lq__crest" vectorEffect="non-scaling-stroke" />
              </svg>
            </span>
          </span>
        </span>
      </Orb>
    </span>
  )
}
