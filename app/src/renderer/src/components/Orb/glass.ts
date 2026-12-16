// Pixel shaders for the glass orb. Pure functions over RGBA buffers, no DOM, so they run
// anywhere (sprite.ts caches their output as images; glass.check.ts runs them in node).
// Geometry: unit sphere seen head-on, x right, y down, z toward the viewer. Light from top-left.
// Shading happens in linear light; buffers are sRGB.

/** linear-light colour, 0..1 per channel */
export type RGB = [number, number, number]

export const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

const LUT = new Uint8ClampedArray(4097)
for (let i = 0; i <= 4096; i++) {
  const c = i / 4096
  LUT[i] = Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255)
}
const toSrgb8 = (c: number) => LUT[Math.round(Math.min(1, Math.max(0, c)) * 4096)]

export function hexToLinear(hex: string): RGB {
  const h = hex.trim().replace('#', '')
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)]
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const WHITE: RGB = [1, 1, 1]
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** Edge coverage of the disc for one pixel, so every sprite has a clean antialiased silhouette. */
const coverage = (r: number, size: number) => Math.min(1, Math.max(0, (1 - r) * size * 0.5 + 0.5))

function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/* ------------------------------------------------------------------ silk */

export interface SilkParams {
  /** tint, soft, deep, shadow of one family, linear light */
  tones: [RGB, RGB, RGB, RGB]
  /** CSS-style angle of the fall from light to dark, degrees (0 = toward top) */
  angle: number
  /** sheen centre along the fall, -1..1 */
  band: number
  /** sheen half-width */
  width: number
  /** curvature of the sheen across the fall: silk draped over a form */
  bend: number
  /** second, crisper fold: offset from the sheen, curvature and width */
  fold: { at: number; bend: number; width: number }
  /** soft pool of light in field coordinates */
  pool: [number, number]
  /** 'topic' turns the fall into a radial pool */
  radial: boolean
  /** grain and ripple phase */
  seed: number
}

/**
 * The silk field on the sheet held inside the glass, u and v roughly -1.6..1.6.
 * Built once per orb; each call writes linear RGB into `c` (no allocation per pixel).
 */
function silkField(p: SilkParams, detail: number) {
  const [t1, t2, t3, t4] = p.tones
  const rad = (p.angle * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  const b = p.band
  const w = p.width
  // stops of the fall: lifted soft tone, soft, the sheen (tint pushed toward white), soft, deep, shadow
  const sheen = mix(t1, WHITE, 0.3)
  const at = [b - 1.4, b - 2.6 * w, b, b + 1.4 * w, b + 3.2 * w + 0.08, b + 3.2 * w + 0.6]
  const col = [mix(t2, t1, 0.4), t2, sheen, t2, t3, t4]
  const c = new Float64Array(3)
  return (u: number, v: number) => {
    const along = p.radial ? Math.hypot(u - p.pool[0], v - p.pool[1]) * 1.3 - 0.9 : u * dx + v * dy
    const across = -u * dy + v * dx
    const x = along + p.bend * across * across + 0.035 * Math.sin(across * 3.1 + p.seed)
    let i = 1
    while (i < at.length - 1 && x > at[i]) i++
    const t = smooth(at[i - 1], at[i], x)
    // the fold: a narrow bright crease with its own shadow just after it
    const f = (along + p.fold.bend * across * across - b - p.fold.at) / p.fold.width
    const crease = 0.38 * detail * Math.exp(-f * f)
    const dip = 0.22 * detail * Math.exp(-((f - 2.4) ** 2) / 2.2)
    const pu = u - p.pool[0]
    const pv = v - p.pool[1]
    const pool = 0.22 * Math.exp(-(pu * pu + pv * pv) * 3)
    for (let ch = 0; ch < 3; ch++) {
      let v = col[i - 1][ch] + (col[i][ch] - col[i - 1][ch]) * t
      v += (sheen[ch] - v) * crease
      v += (t4[ch] - v) * dip
      c[ch] = v + (t1[ch] - v) * pool
    }
    return c
  }
}

/** Shaders yield every few rows so sprite.ts can spread the work over idle slices. */
const ROWS = 8

/**
 * The silk as seen through the ball: magnified at the centre, compressed and
 * pulled in from beyond the rim toward the edge, with a faint split of the
 * channels at the rim (dispersion). Opaque inside the disc, transparent outside.
 */
export function* shadeSilk(out: Uint8ClampedArray, size: number, p: SilkParams) {
  // small orbs keep only the main sheen: a fold at that size reads as a toy marble's stripe
  const field = silkField(p, smooth(32, 128, size))
  const seed = Math.round(p.seed * 1000)
  for (let j = 0; j < size; j++) {
    if (j % ROWS === 0) yield
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * 2 - 1
      const y = ((j + 0.5) / size) * 2 - 1
      const r = Math.hypot(x, y)
      const k = (j * size + i) * 4
      const cov = coverage(r, size)
      if (cov <= 0) {
        out[k + 3] = 0
        continue
      }
      // sampled radius over r: 1.6x magnification at the centre, steep compression at the rim
      const rc = Math.min(r, 1)
      const m = 0.6 + 1.1 * rc ** 6
      let cr: number, cg: number, cb: number
      if (rc > 0.72) {
        const spread = 0.05 * ((rc - 0.72) / 0.28) ** 2
        cr = field(x * m * (1 - spread), y * m * (1 - spread))[0]
        cb = field(x * m * (1 + spread), y * m * (1 + spread))[2]
        cg = field(x * m, y * m)[1]
      } else {
        const c = field(x * m, y * m)
        cr = c[0]
        cg = c[1]
        cb = c[2]
      }
      const g = 1 + (hash(i, j, seed) - 0.5) * 0.045
      out[k] = toSrgb8(cr * g)
      out[k + 1] = toSrgb8(cg * g)
      out[k + 2] = toSrgb8(cb * g)
      out[k + 3] = Math.round(cov * 255)
    }
  }
}

/* ----------------------------------------------------------------- shell */

/**
 * The glass itself, as an overlay for any content: absorption ring just inside
 * the rim, fresnel reflection of a bright studio (pale room, tinted table below),
 * a thin bright edge, and light gathered on the side away from the light.
 * Encoded as one straight-alpha layer drawn over the content.
 */
export function* shadeShell(out: Uint8ClampedArray, size: number, glow: RGB, clear = false) {
  // the glass darkens toward a saturated deep of its own tint
  const deep: RGB = [0.45 * glow[0] ** 2.5, 0.45 * glow[1] ** 2.5, 0.45 * glow[2] ** 2.5]
  const room = mix(WHITE, glow, 0.25)
  const table = mix([0.62, 0.62, 0.62], glow, 0.45)
  const lit = mix(glow, WHITE, 0.6)
  const gatherAt = Math.atan2(0.68, 0.48)
  const lightAt = Math.atan2(-0.8, -0.6)
  const ringDepth = clear ? 0.3 : 0.5
  const light = new Float64Array(3)
  for (let j = 0; j < size; j++) {
    if (j % ROWS === 0) yield
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * 2 - 1
      const y = ((j + 0.5) / size) * 2 - 1
      const r = Math.hypot(x, y)
      const k = (j * size + i) * 4
      const cov = coverage(r, size)
      if (cov <= 0) {
        out[k + 3] = 0
        continue
      }
      const rc = Math.min(r, 0.9999)
      const z = Math.sqrt(1 - rc * rc)
      const F = 0.04 + 0.96 * (1 - z) ** 6
      // reflected view ray; its y says whether the rim sees the room above or the table below
      const ry = 2 * z * y
      const toTable = smooth(-0.05, 0.45, ry)
      // dark ring: rays near the rim travel the long way through tinted glass
      // plus a crisp dark line just inside the bright edge, where the rim refracts the dark table
      // the rim is not a drawn outline: the edge line is brightest facing the light and where the
      // gathered light exits, the dark hairline strongest on the sides between
      const facing = 0.5 + 0.5 * Math.cos(Math.atan2(y, x) - lightAt)
      const exits = 0.5 + 0.5 * Math.cos(Math.atan2(y, x) - gatherAt)
      const lit2 = Math.max(facing, exits) ** 2
      const ring = ringDepth * Math.exp(-(((rc - 0.9) / 0.07) ** 2)) + 0.1 * rc ** 4 + 0.55 * (1 - 0.7 * lit2) * Math.exp(-(((rc - 0.972) / 0.011) ** 2))
      // light entering top-left is focused onto the inside of the lower-right rim
      let da = Math.atan2(y, x) - gatherAt
      da = Math.atan2(Math.sin(da), Math.cos(da))
      const gather = (clear ? 0.4 : 0.85) * Math.exp(-((da / 0.75) ** 2)) * Math.exp(-(((rc - 0.82) / 0.11) ** 2))
      const edge = (0.2 + 0.5 * lit2) * smooth(0.965, 0.995, rc)
      // absorption is approximated as `content over deep` (exact when deep is near black), so
      // content * (1 - a) + light, with a = 1 - (1 - ring)(1 - F); added light may raise a further
      let a = 1 - (1 - ring) * (1 - F)
      for (let ch = 0; ch < 3; ch++) {
        const env = room[ch] + (table[ch] - room[ch]) * toTable
        light[ch] = deep[ch] * ring * (1 - F) + env * F + lit[ch] * gather + edge
        a = Math.max(a, light[ch])
      }
      a = Math.min(1, a)
      for (let ch = 0; ch < 3; ch++) out[k + ch] = toSrgb8(a > 0.001 ? light[ch] / a : 0)
      out[k + 3] = Math.round(a * cov * 255)
    }
  }
}

/* ----------------------------------------------------------------- gloss */

/**
 * A reflected light, placed on the ball in polar terms: centred at angle `at`
 * and radius `r`, spanning ±`span` radians along the rim and ±`w` across it.
 * Superellipse edges (crisp, rounded ends) so it reads as a window following the
 * curvature; `fade` softens the inner edge so the light sinks into the glass.
 */
interface Light {
  at: number
  r: number
  span: number
  w: number
  power: number
  fade: boolean
}

/** Studio lights: a wide soft-box along the upper-left rim, a small hard lamp below it, a strip on the right. */
const LIGHTS: Light[] = [
  { at: Math.atan2(-0.8, -0.6), r: 0.8, span: 0.72, w: 0.13, power: 0.92, fade: true },
  { at: Math.atan2(-0.56, -0.46), r: 0.6, span: 0.075, w: 0.04, power: 1, fade: false },
  { at: Math.atan2(0.15, 1), r: 0.9, span: 0.55, w: 0.028, power: 0.3, fade: false },
]

function lightAt(x: number, y: number) {
  const r = Math.hypot(x, y)
  const t = Math.atan2(y, x)
  let a = 0
  for (const l of LIGHTS) {
    let dt = t - l.at
    dt = Math.atan2(Math.sin(dt), Math.cos(dt))
    // the span is an arc length: narrower in angle near the rim, so ends stay round
    const q = (Math.abs(dt * r) / (l.span * l.r)) ** 4 + (Math.abs(r - l.r) / l.w) ** 4
    if (q > 1) continue
    a = Math.max(a, l.power * (l.fade ? smooth(l.r - l.w, l.r + l.w * 0.5, r) : 1))
  }
  return a
}

/** White window reflections on transparent, 2x2 supersampled so the edges stay crisp but clean. */
export function* shadeGloss(out: Uint8ClampedArray, size: number) {
  const n = 2
  for (let j = 0; j < size; j++) {
    if (j % ROWS === 0) yield
    for (let i = 0; i < size; i++) {
      let sum = 0
      for (let sj = 0; sj < n; sj++) {
        for (let si = 0; si < n; si++) {
          const x = ((i + (si + 0.5) / n) / size) * 2 - 1
          const y = ((j + (sj + 0.5) / n) / size) * 2 - 1
          if (x * x + y * y < 1) sum += lightAt(x, y)
        }
      }
      const k = (j * size + i) * 4
      out[k] = out[k + 1] = out[k + 2] = 255
      out[k + 3] = Math.round((sum / (n * n)) * 255)
    }
  }
}
