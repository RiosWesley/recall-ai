// Self-check for the orb shaders: `node src/components/Orb/glass.check.ts` (Node >= 22.18).
// The same inputs give the same pixels (sprite.ts caches by id on that promise), the silk
// is opaque inside the disc and transparent outside, and every layer is clear outside it.
import { hexToLinear, shadeGloss, shadeShell, shadeSilk, type SilkParams } from './glass.ts'

const size = 64
const params: SilkParams = {
  tones: ['#f6ecee', '#d5a7b1', '#7e3546', '#2a0e16'].map(hexToLinear) as SilkParams['tones'],
  angle: 135,
  band: -0.3,
  width: 0.1,
  bend: 0.25,
  fold: { at: 0.25, bend: 0.45, width: 0.04 },
  pool: [-0.4, -0.5],
  radial: false,
  seed: 3.1,
}

const render = (shader: (out: Uint8ClampedArray) => Generator) => {
  const out = new Uint8ClampedArray(size * size * 4)
  for (const _ of shader(out));
  return out
}
const alpha = (px: Uint8ClampedArray, i: number, j: number) => px[(j * size + i) * 4 + 3]
const fail = (msg: string) => {
  throw new Error(`glass.check: ${msg}`)
}

const silk = render((o) => shadeSilk(o, size, params))
const again = render((o) => shadeSilk(o, size, params))
if (silk.some((v, i) => v !== again[i])) fail('silk is not deterministic')
if (alpha(silk, size / 2, size / 2) !== 255 || alpha(silk, size / 2, 4) !== 255) fail('silk must be opaque inside the disc')

const layers = { silk, shell: render((o) => shadeShell(o, size, params.tones[1])), gloss: render((o) => shadeGloss(o, size)) }
for (const [name, px] of Object.entries(layers)) {
  for (const [i, j] of [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]]) {
    if (alpha(px, i, j) !== 0) fail(`${name} must be transparent outside the disc`)
  }
}
console.log('glass.check: ok')
