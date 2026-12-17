import { useEffect, useRef, useState } from 'react'
import { SignatureFill, type FillKind } from './SignatureFill'
import type { Family } from './families'
import { useAppearance } from '../../lib/appearance'
import './PhotoFill.css'

interface Props {
  /** recall-photo:// address; null or a file that fails to load leaves the silk */
  src?: string | null
  seed: string
  family: Family
  kind?: FillKind
}

/** addresses that failed once this session: their orbs go straight to the silk */
const broken = new Set<string>()

/**
 * What an orb holds for someone: their photo seen through the plain lens, over their silk. The silk
 * is the fallback (no photo, still loading, failed) and the family stays on the rim as a tint, so a
 * person keeps their colour with or without a face. The photo fades in once, only when it arrives late.
 */
export function PhotoFill({ src, seed, family, kind = 'person' }: Props) {
  // Ajustes > Aparência can turn faces off: everyone shows their silk
  const { fotos } = useAppearance()
  const usable = fotos && src && !broken.has(src) ? src : null
  const [failed, setFailed] = useState<string | null>(null)
  const img = useRef<HTMLImageElement>(null)
  const late = useRef(false)

  useEffect(() => {
    const el = img.current
    // already decoded (cached, or a clone made by lib/flip): shown as is, no fade
    late.current = !!el && !el.complete
  }, [usable])

  return (
    <>
      <SignatureFill seed={seed} family={family} kind={kind} />
      {usable && failed !== usable && (
        <span className="orb__photo">
          <img
            ref={img}
            src={usable}
            alt=""
            draggable={false}
            decoding="async"
            onLoad={(e) => late.current && e.currentTarget.parentElement?.animate([{ opacity: 0 }, {}], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })}
            onError={() => (broken.add(usable), setFailed(usable))}
          />
        </span>
      )}
    </>
  )
}
