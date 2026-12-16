// Orb images, rendered once per key by the shaders in glass.ts and cached as blob URLs.
// Every orb on screen is then plain <img> layers: no per-orb filter, blur or canvas.
// Rendering runs in short slices between frames, so a screen full of new orbs never delays input.
import { useEffect, useReducer } from 'react'
import { hexToLinear, shadeGloss, shadeShell, shadeSilk, type RGB, type SilkParams } from './glass'
import { makeSignature, hashString } from './signature'
import type { Family } from './families'
import type { FillKind } from './SignatureFill'

const BUCKETS = [32, 64, 96, 128, 192, 256, 384, 512, 768]

/** Pixel size to render an orb of `size` CSS px: device pixels plus headroom for zoom and swell. */
export function bucket(size: number) {
  const want = size * (window.devicePixelRatio || 1) * 1.25
  return BUCKETS.find((b) => b >= want) ?? BUCKETS[BUCKETS.length - 1]
}

type Shader = (out: Uint8ClampedArray) => Generator

interface Job {
  /** what is drawn (shader and its inputs), independent of size */
  id: string
  size: number
  shader: Shader
  run?: { pixels: Uint8ClampedArray; steps: Generator }
}

/** rendered images: id -> size -> url */
const done = new Map<string, Map<number, string>>()
const waiting = new Map<string, Set<() => void>>()
const queue: Job[] = []
const SLICE_MS = 6
let pumping = false
// a message turn yields to input and rendering without setTimeout's 4ms clamp
const tick = new MessageChannel()
tick.port1.onmessage = () => pump()
const later = () => tick.port2.postMessage(0)

/**
 * Wraps RGBA pixels as an uncompressed 32-bit BMP (V4 header with an alpha mask).
 * PNG encoding (canvas.toBlob) costs tens of ms per image on the main thread; this is a copy.
 */
function bmp(rgba: Uint8ClampedArray, size: number): Blob {
  const head = 14 + 108
  const buf = new ArrayBuffer(head + rgba.length)
  const v = new DataView(buf)
  v.setUint16(0, 0x4d42, true) // "BM"
  v.setUint32(2, buf.byteLength, true)
  v.setUint32(10, head, true)
  v.setUint32(14, 108, true)
  v.setInt32(18, size, true)
  v.setInt32(22, -size, true) // top-down rows
  v.setUint16(26, 1, true)
  v.setUint16(28, 32, true)
  v.setUint32(30, 3, true) // BI_BITFIELDS
  v.setUint32(34, rgba.length, true)
  v.setUint32(54, 0x00ff0000, true) // R, G, B, A masks
  v.setUint32(58, 0x0000ff00, true)
  v.setUint32(62, 0x000000ff, true)
  v.setUint32(66, 0xff000000, true)
  v.setUint32(70, 0x73524742, true) // "sRGB"
  const px = new Uint8Array(buf, head)
  for (let i = 0; i < rgba.length; i += 4) {
    px[i] = rgba[i + 2]
    px[i + 1] = rgba[i + 1]
    px[i + 2] = rgba[i]
    px[i + 3] = rgba[i + 3]
  }
  return new Blob([buf], { type: 'image/bmp' })
}

function finish(job: Job, pixels: Uint8ClampedArray) {
  const sizes = done.get(job.id) ?? new Map<number, string>()
  sizes.set(job.size, URL.createObjectURL(bmp(pixels, job.size)))
  done.set(job.id, sizes)
  const key = `${job.id}|${job.size}`
  waiting.get(key)?.forEach((cb) => cb())
  waiting.delete(key)
}

/** The exact size if rendered, else the closest size already rendered for the same image (larger first). */
function lookup(id: string, size: number) {
  const sizes = done.get(id)
  if (!sizes) return { url: undefined, exact: false }
  const exact = sizes.get(size)
  if (exact) return { url: exact, exact: true }
  const near = [...sizes.keys()].sort((a, b) => (a >= size ? a - size : 1e6 + size - a) - (b >= size ? b - size : 1e6 + size - b))[0]
  return { url: sizes.get(near), exact: false }
}

function pump() {
  const t0 = performance.now()
  while (queue.length && performance.now() - t0 < SLICE_MS) {
    const job = queue[0]
    if (!job.run) {
      const pixels = new Uint8ClampedArray(job.size * job.size * 4)
      job.run = { pixels, steps: job.shader(pixels) }
    }
    if (job.run.steps.next().done) {
      queue.shift()
      finish(job, job.run.pixels)
    }
  }
  pumping = queue.length > 0
  if (pumping) later()
}

/**
 * The image `id` at `size`. Until that size is rendered it returns another size of
 * the same image if one exists (so a clone or a resized orb never shows bare), else
 * undefined; the exact size is queued and the caller re-renders when it is ready.
 */
function useSprite(id: string, size: number, shader: Shader): string | undefined {
  const [, ready] = useReducer((n: number) => n + 1, 0)
  const { url, exact } = lookup(id, size)
  useEffect(() => {
    if (lookup(id, size).exact) return
    const key = `${id}|${size}`
    let subs = waiting.get(key)
    if (!subs) {
      waiting.set(key, (subs = new Set()))
      queue.push({ id, size, shader })
      if (!pumping) {
        pumping = true
        later()
      }
    }
    subs.add(ready)
    return () => void subs.delete(ready)
    // the id names the shader and its inputs
  }, [id, size, exact])
  return url
}

/** Tokens are the source of truth for colour: read `var(--x)` or a hex from the stylesheet. */
function cssColor(value: string): RGB {
  const m = /^var\((--[\w-]+)\)$/.exec(value.trim())
  const v = (m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]) : value).trim()
  return hexToLinear(v.startsWith('#') ? v : '#c4c5c1')
}

const tones = (f: Family) => [1, 2, 3, 4].map((n) => cssColor(`var(--fam-${f}-${n})`)) as SilkParams['tones']

/** Per-id silk: the signature decides where the sheen falls, how wide, how it drapes and folds. */
function silkParams(seed: string, family: Family, kind: FillKind): SilkParams {
  const s = makeSignature(seed)
  const bend = 0.12 + ((130 - s.arc.dist) / 50) * 0.3
  return {
    tones: tones(family),
    angle: s.angle,
    band: (s.band - 47) / 50 - 0.25 + (s.balance - 0.5) * 0.2,
    width: s.width / 100,
    bend,
    fold: { at: 0.25 + s.arc.shift / 100, bend: bend * 1.8, width: s.arc.width / 100 },
    pool: [s.pool[0] / 50 - 1, s.pool[1] / 50 - 1],
    radial: kind === 'topic',
    seed: (hashString(seed) % 1000) / 100,
  }
}

/** Silk is soft, so it renders at half the orb's pixels and the GPU upscales it; the shell keeps the crisp lines. */
export function useSilk(seed: string, family: Family, kind: FillKind, orbPx: number) {
  const size = Math.max(32, orbPx / 2)
  return useSprite(`silk|${seed}|${family}|${kind}`, size, (out) => shadeSilk(out, size, silkParams(seed, family, kind)))
}

export const useShell = (glow: string, clear: boolean, size: number) =>
  useSprite(`shell|${glow}|${clear}`, size, (out) => shadeShell(out, size, cssColor(glow), clear))

export const useGloss = (size: number) => useSprite('gloss', size, (out) => shadeGloss(out, size))
