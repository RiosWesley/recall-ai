import { useMemo } from 'react'

/** The orb content box is 124% of the orb (inset -12%), so the lens can pull in content from beyond the rim. */
export const CONTENT_OVERSCAN = 1.24
const SCALE = 0.3 // max displacement as a fraction of the content box

/**
 * Builds a displacement map for a convex lens: magnified centre (0.74x
 * sampling) and compressed rim (content beyond the edge squeezed in).
 * Rendered once per app; every Orb points at the same filter.
 */
function buildLensMap(size = 512): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const R = 1 / CONTENT_OVERSCAN
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size * 2 - 1
      const v = (y + 0.5) / size * 2 - 1
      const r = Math.hypot(u, v)
      const t = Math.min(r / R, 1.05)
      const s = 0.74 * t + 0.4 * t ** 4 // sampled radius, orb-relative: ~1.35x at the centre, compressed toward the rim
      const k = r > 0 ? ((s - t) * R) / r / 2 : 0 // per-unit offset in box fraction
      const i = (y * size + x) * 4
      img.data[i] = Math.round((0.5 + (u * k) / SCALE) * 255)
      img.data[i + 1] = Math.round((0.5 + (v * k) / SCALE) * 255)
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}

/** Mount once near the root. Orbs reference it as url(#orb-lens). */
export function LensFilter() {
  const href = useMemo(buildLensMap, [])
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <filter
        id="orb-lens"
        x="0"
        y="0"
        width="1"
        height="1"
        primitiveUnits="objectBoundingBox"
        colorInterpolationFilters="sRGB"
      >
        <feImage href={href} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale={SCALE} xChannelSelector="R" yChannelSelector="G" result="bent" />
        {/* sub-pixel smoothing hides displacement stair-steps */}
        <feGaussianBlur in="bent" stdDeviation="0.0015" />
      </filter>
    </svg>
  )
}
