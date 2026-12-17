// The app icon: one fjord orb drawn by the same shaders as the orbs on screen (glass.ts), so the icon
// is the app's own material and not a drawing of it. Writes build/icon.ico (16 to 256 px) and
// build/icon.png (512 px, for the installer and previews).
//   node scripts/icon.ts [seed]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync, crc32 } from 'node:zlib'
import { hexToLinear, shadeGloss, shadeShell, shadeSilk, type SilkParams } from '../src/renderer/src/components/Orb/glass.ts'
import { hashString, makeSignature } from '../src/renderer/src/components/Orb/signature.ts'

const root = join(import.meta.dirname, '..')
const SEED = process.argv[2] ?? 'recall'
const FAMILY = 'fjord'
const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]

/** The family's four tones, read from the tokens so the icon follows the app's colours. */
function tones(): SilkParams['tones'] {
  const css = readFileSync(join(root, 'src/renderer/src/styles/tokens.css'), 'utf8')
  return [1, 2, 3, 4].map((n) => {
    const m = new RegExp(`--fam-${FAMILY}-${n}:\\s*(#[0-9a-f]{3,6})`, 'i').exec(css)
    if (!m) throw new Error(`--fam-${FAMILY}-${n} not found in tokens.css`)
    return hexToLinear(m[1])
  }) as SilkParams['tones']
}

/** Same mapping from a seed to silk as sprite.ts, kind "memory". */
function silkParams(): SilkParams {
  const s = makeSignature(SEED)
  const bend = 0.12 + ((130 - s.arc.dist) / 50) * 0.3
  return {
    tones: tones(),
    angle: s.angle,
    band: (s.band - 47) / 50 - 0.25 + (s.balance - 0.5) * 0.2,
    width: s.width / 100,
    bend,
    fold: { at: 0.25 + s.arc.shift / 100, bend: bend * 1.8, width: s.arc.width / 100 },
    pool: [s.pool[0] / 50 - 1, s.pool[1] / 50 - 1],
    radial: false,
    seed: (hashString(SEED) % 1000) / 100,
  }
}

const run = (size: number, shader: (out: Uint8ClampedArray) => Generator) => {
  const out = new Uint8ClampedArray(size * size * 4)
  for (const _ of shader(out));
  return out
}

/** Straight-alpha "over", in 8-bit sRGB like the browser composites the orb's <img> layers. */
function over(dst: Uint8ClampedArray, src: Uint8ClampedArray) {
  for (let k = 0; k < dst.length; k += 4) {
    const sa = src[k + 3] / 255
    const da = dst[k + 3] / 255
    const a = sa + da * (1 - sa)
    for (let c = 0; c < 3; c++) dst[k + c] = a > 0 ? (src[k + c] * sa + dst[k + c] * da * (1 - sa)) / a : 0
    dst[k + 3] = a * 255
  }
}

/** One square image with the orb centred and a small clear margin, as Windows icons have. */
function orb(size: number): Uint8ClampedArray {
  const margin = Math.max(1, Math.round(size * 0.04))
  const d = size - 2 * margin
  const params = silkParams()
  const body = run(d, (o) => shadeSilk(o, d, params))
  over(body, run(d, (o) => shadeShell(o, d, params.tones[1])))
  over(body, run(d, (o) => shadeGloss(o, d)))
  const out = new Uint8ClampedArray(size * size * 4)
  for (let j = 0; j < d; j++) out.set(body.subarray(j * d * 4, (j + 1) * d * 4), ((j + margin) * size + margin) * 4)
  return out
}

function png(rgba: Uint8ClampedArray, size: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8)
    head.writeUInt32BE(data.length, 0)
    head.write(type, 4, 'ascii')
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0)
    return Buffer.concat([head, data, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr.set([8, 6, 0, 0, 0], 8) // 8-bit RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let j = 0; j < size; j++) raw.set(rgba.subarray(j * size * 4, (j + 1) * size * 4), j * (size * 4 + 1) + 1)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

/** Classic 32-bit DIB for an icon entry (bottom-up BGRA plus an AND mask), read by every Windows shell. */
function dib(rgba: Uint8ClampedArray, size: number): Buffer {
  const maskRow = Math.ceil(size / 32) * 4
  const out = Buffer.alloc(40 + size * size * 4 + maskRow * size)
  out.writeUInt32LE(40, 0)
  out.writeInt32LE(size, 4)
  out.writeInt32LE(size * 2, 8) // colour plus mask
  out.writeUInt16LE(1, 12)
  out.writeUInt16LE(32, 14)
  for (let j = 0; j < size; j++) {
    const row = 40 + (size - 1 - j) * size * 4
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4
      out.set([rgba[k + 2], rgba[k + 1], rgba[k], rgba[k + 3]], row + i * 4)
      if (rgba[k + 3] === 0) {
        const m = 40 + size * size * 4 + (size - 1 - j) * maskRow + (i >> 3)
        out[m] |= 0x80 >> (i & 7)
      }
    }
  }
  return out
}

function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, data }, n) => {
    const e = 6 + 16 * n
    head[e] = size >= 256 ? 0 : size
    head[e + 1] = size >= 256 ? 0 : size
    head.writeUInt16LE(1, e + 4)
    head.writeUInt16LE(32, e + 6)
    head.writeUInt32LE(data.length, e + 8)
    head.writeUInt32LE(offset, e + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map((i) => i.data)])
}

const outDir = join(root, 'build')
mkdirSync(outDir, { recursive: true })
// the 256 entry is PNG (as Windows expects for that size), the rest plain DIBs
const entries = ICO_SIZES.map((size) => ({ size, data: size >= 256 ? png(orb(size), size) : dib(orb(size), size) }))
writeFileSync(join(outDir, 'icon.ico'), ico(entries))
writeFileSync(join(outDir, 'icon.png'), png(orb(512), 512))
console.log(`build/icon.ico (${ICO_SIZES.join(', ')} px) and build/icon.png (512 px), seed "${SEED}"`)
