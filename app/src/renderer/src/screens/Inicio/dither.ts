// The picture behind the top of Início: a quiet landscape of hills in one orb family, printed in
// ordered dither. Drawn from a seed (the day), so it is the same all day and another one tomorrow.

/** 8x8 Bayer matrix: the classic ordered-dither pattern */
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21]
export const threshold = (x: number, y: number) => (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64

/** small seeded generator (mulberry32): the same seed always draws the same hills */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const seedOf = (text: string) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)

/**
 * How dark each point is, 0 (paper) to 1. `u`, `v` run 0..1 across and down; `aspect` is width / height.
 * A sky that glows where the orbs rest, then ridges one behind the other, each fading into mist at its foot.
 */
export function scene(seed: number, aspect: number): (u: number, v: number) => number {
  const r = random(seed)
  const glow = { x: 0.2 + r() * 0.1, y: 0.3 + r() * 0.1 }
  const ridges = Array.from({ length: 4 }, (_, i) => ({
    base: 0.52 + i * 0.125 + r() * 0.03,
    amp: 0.085 - i * 0.012,
    f: 1.1 + r() * 1.3 + i * 0.5,
    ph: r() * 6.283,
    f2: 4 + r() * 5,
    ph2: r() * 6.283,
    tone: 0.3 + i * 0.2,
  }))
  return (u, v) => {
    const x = u * aspect
    const d2 = (x - glow.x * aspect) ** 2 + (v - glow.y) ** 2
    let t = 0.3 - 0.14 * v - 0.3 * Math.exp(-d2 / 0.09)
    for (const h of ridges) {
      const y = h.base + h.amp * Math.sin(x * h.f + h.ph) + h.amp * 0.28 * Math.sin(x * h.f2 + h.ph2)
      if (v > y) t = h.tone - 0.26 * Math.min(1, (v - y) / 0.22)
    }
    return Math.min(1, Math.max(0, t))
  }
}

export type Rgb = [number, number, number]

/**
 * Fills the pixels. Printed (the default), each one takes one of the palette's tones, chosen by the
 * dither pattern; `smooth` blends neighbouring tones instead, for a satin picture with no dots.
 */
export function paint(data: Uint8ClampedArray, width: number, height: number, palette: Rgb[], tone: (u: number, v: number) => number, smooth = false) {
  const steps = palette.length - 1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const level = tone((x + 0.5) / width, (y + 0.5) / height) * steps
      const low = Math.min(steps, Math.floor(level))
      const part = level - low
      const a = palette[low]
      const b = palette[Math.min(steps, low + 1)]
      const k = smooth ? part : part > threshold(x, y) ? 1 : 0
      const i = (y * width + x) * 4
      data[i] = a[0] + (b[0] - a[0]) * k
      data[i + 1] = a[1] + (b[1] - a[1]) * k
      data[i + 2] = a[2] + (b[2] - a[2]) * k
      data[i + 3] = 255
    }
  }
}
