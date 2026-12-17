// Deterministic per-id variation of a silk-sheen fill. Same id, same look everywhere.

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function rng(seed: string): () => number {
  let a = hashString(seed)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Signature {
  /** direction of the light band, degrees */
  angle: number
  /** band centre along the gradient, 0-100 */
  band: number
  /** band half-width, % */
  width: number
  /** 0 = mostly light field, 1 = mostly deep field */
  balance: number
  /** soft secondary pool of light (x, y in %) */
  pool: [number, number]
  /** second, crisper band: an arc of a large circle, so it bends like silk wrapped on a sphere */
  arc: { dist: number; shift: number; width: number }
}

export function makeSignature(id: string): Signature {
  const r = rng(id)
  return {
    angle: 115 + r() * 50 + (r() > 0.75 ? 180 : 0),
    band: 34 + r() * 26,
    width: 5 + r() * 9,
    balance: r(),
    pool: [15 + r() * 70, 10 + r() * 50],
    // drawn last so existing looks keep their band, angle and pool
    arc: { dist: 80 + r() * 50, shift: -10 + r() * 14, width: 2.5 + r() * 3 },
  }
}
