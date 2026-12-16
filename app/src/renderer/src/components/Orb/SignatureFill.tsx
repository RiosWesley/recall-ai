import { useContext } from 'react'
import { useSilk } from './sprite'
import { OrbPixels } from './context'
import { Layer } from './Layer'
import { tone, type Family } from './families'
import './SignatureFill.css'

export type FillKind = 'person' | 'memory' | 'topic'

interface Props {
  seed: string
  family: Family
  kind?: FillKind
}

/**
 * The silk inside an Orb, already seen through the glass: one tonal family, a
 * sheen falling from tint into shadow with a crisper fold, magnified at the
 * centre and compressed toward the rim, with fine grain. Same id, same silk
 * everywhere. Swap for an <img> when a real photo exists.
 */
export function SignatureFill({ seed, family, kind = 'person' }: Props) {
  const px = useContext(OrbPixels)
  const src = useSilk(seed, family, kind, px)
  // until the silk is rendered (first sight of this orb only), a plain fall of the same tones holds its place
  const pending = `linear-gradient(140deg, ${tone(family, 2)}, ${tone(family, 1)} 30%, ${tone(family, 2)} 45%, ${tone(family, 3)} 75%, ${tone(family, 4)})`
  return (
    <>
      <span className="orb__silk" style={{ background: pending }} />
      <Layer className="orb__silk" src={src} />
    </>
  )
}
