import { LiquidNeck } from '../../components/Orb/LiquidNeck'
import { tone, type Family } from '../../components/Orb/families'
import { BOX, joinWidth, slots } from './clusterLayout'

interface Props {
  families: Family[]
  pairs: [number, number][]
  selected: number
}

const shade = (f: Family, alpha: number) => `color-mix(in oklab, color-mix(in oklab, ${tone(f, 2)} 30%, #121626) ${alpha}%, transparent)`
const lit = (f: Family, alpha: number) => `color-mix(in oklab, color-mix(in oklab, ${tone(f, 2)} 55%, #fff) ${alpha}%, transparent)`

/**
 * The table under the cluster: every orb's shadow and caustic, then the liquid
 * necks, in one SVG below all the glass. Overlapping orbs would otherwise cast
 * their shadow and caustic onto each other's faces, which reads as fog.
 * useClusterLife moves each `[data-floor]` group and re-shapes each neck.
 */
export function ClusterFloor({ families, pairs, selected }: Props) {
  const used = [...new Set(families)]
  return (
    <svg className="cluster__floor" viewBox={`0 0 ${BOX.w} ${BOX.h}`} aria-hidden>
      <defs>
        {used.map((f) => (
          <g key={f}>
            <radialGradient id={`cl-contact-${f}`}>
              <stop offset="0" style={{ stopColor: shade(f, 34) }} />
              <stop offset="0.6" style={{ stopColor: shade(f, 10) }} />
              <stop offset="1" style={{ stopColor: shade(f, 0) }} />
            </radialGradient>
            <radialGradient id={`cl-cast-${f}`}>
              <stop offset="0" style={{ stopColor: shade(f, 14) }} />
              <stop offset="0.55" style={{ stopColor: `color-mix(in oklab, ${tone(f, 2)} 16%, transparent)` }} />
              <stop offset="1" style={{ stopColor: shade(f, 0) }} />
            </radialGradient>
            <radialGradient id={`cl-caustic-${f}`}>
              <stop offset="0" style={{ stopColor: lit(f, 95) }} />
              <stop offset="0.55" style={{ stopColor: `color-mix(in oklab, ${tone(f, 2)} 45%, transparent)` }} />
              <stop offset="1" style={{ stopColor: lit(f, 0) }} />
            </radialGradient>
          </g>
        ))}
      </defs>
      {slots.slice(0, families.length).map((s, i) => {
        const r = s.d / 2
        const f = families[i]
        return (
          <g key={i} data-floor>
            <g className={i === selected ? 'cluster__shadow is-selected' : 'cluster__shadow'} style={{ transformOrigin: `${s.x}px ${s.y + r}px` }}>
              <ellipse cx={s.x + r * 0.14} cy={s.y + r * 1.02} rx={r * 1.0} ry={r * 0.36} fill={`url(#cl-cast-${f})`} />
              <ellipse cx={s.x} cy={s.y + r * 0.95} rx={r * 0.72} ry={r * 0.2} fill={`url(#cl-contact-${f})`} />
              <ellipse cx={s.x + r * 0.26} cy={s.y + r * 1.04} rx={r * 0.42} ry={r * 0.13} fill={`url(#cl-caustic-${f})`} />
            </g>
          </g>
        )
      })}
      {pairs.map(([a, b]) => (
        <g key={`${a}-${b}`} data-join={`${a}-${b}`}>
          <LiquidNeck
            id={`cl-${a}-${b}`}
            a={{ x: slots[a].x, y: slots[a].y, r: slots[a].d / 2 }}
            b={{ x: slots[b].x, y: slots[b].y, r: slots[b].d / 2 }}
            fa={families[a]}
            fb={families[b]}
            width={joinWidth(slots[a], slots[b])}
            alpha={0.9}
          />
        </g>
      ))}
    </svg>
  )
}
