import { useMemo, type CSSProperties } from 'react'
import { makeSignature } from './signature'
import { tone, type Family } from './families'
import './SignatureFill.css'

export type FillKind = 'person' | 'memory' | 'topic'

interface Props {
  seed: string
  family: Family
  kind?: FillKind
}

/**
 * Silk-sheen content for the inside of an Orb: one tonal family, a broad soft
 * diagonal band of light falling into shadow, a crisper arced band overlapping
 * it (curved like silk on a sphere), fine grain on top. Swap for an <img> when a real
 * photo exists; Orb only needs a child that fills a square.
 */
export function SignatureFill({ seed, family, kind = 'person' }: Props) {
  const style = useMemo(() => {
    const s = makeSignature(seed)
    const [t, so, d, sh] = [tone(family, 1), tone(family, 2), tone(family, 3), tone(family, 4)]
    // band sits early so every orb keeps a real deep/shadow side (depth under the glass)
    const b = s.band - 10
    const w = s.width
    const lit = Math.round(2 + (1 - s.balance) * 10)
    const sheen = `linear-gradient(${s.angle}deg, ${so} 0%, ${so} ${lit}%, ${t} ${b - w}%, ${t} ${b - w / 3}%, ${so} ${b + w / 2}%, ${d} ${b + w * 2 + 6}%, ${sh} 92%)`
    // crisp arced band: centre far behind the soft band's direction, so the two overlap with different softness
    const rad = (s.angle * Math.PI) / 180
    const [dx, dy] = [Math.sin(rad), -Math.cos(rad)]
    const L = Math.abs(dx) + Math.abs(dy)
    const R = s.arc.dist + ((b + s.arc.shift) / 100 - 0.5) * L * 100
    const S = R + s.arc.width * 3
    const at = (v: number) => `${((v / S) * 100).toFixed(2)}%`
    const arc = `radial-gradient(ellipse ${S}% ${S}% at ${50 - dx * s.arc.dist}% ${50 - dy * s.arc.dist}%, transparent ${at(R - s.arc.width * 2.4)}, color-mix(in oklab, ${t} 62%, transparent) ${at(R - s.arc.width * 0.2)}, color-mix(in oklab, ${t} 40%, transparent) ${at(R + s.arc.width * 0.4)}, color-mix(in oklab, ${d} 22%, transparent) ${at(R + s.arc.width * 1.4)}, transparent ${at(R + s.arc.width * 2.6)})`
    const pool = `radial-gradient(ellipse 60% 45% at ${s.pool[0]}% ${s.pool[1]}%, color-mix(in oklab, ${t} 55%, transparent), transparent 70%)`
    const background =
      kind === 'memory'
        ? // horizon: lit sky over a deep field
          `linear-gradient(${178 + (s.angle % 8)}deg, ${t} 0%, ${so} ${b - 8}%, ${d} ${b + 6}%, ${sh} 100%)`
        : kind === 'topic'
          ? `${arc}, radial-gradient(circle at ${s.pool[0]}% ${s.pool[1]}%, ${t}, ${so} 30%, ${d} 65%, ${sh})`
          : `${arc}, ${pool}, ${sheen}`
    return { background } as CSSProperties
  }, [seed, family, kind])
  return <div className="silk" style={style} />
}
