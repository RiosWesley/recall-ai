import { useEffect, useRef } from 'react'
import { paint, scene, seedOf, type Rgb } from './dither'
import './HeroBackdrop.css'

/** how the picture is finished: printed in dots, or blended smooth like the glass of the orbs */
export type Finish = 'dither' | 'satin'

/** screen pixels per painted dot: printed, large enough to read as print; satin, coarse so the upscale softens every edge */
const DOT: Record<Finish, number> = { dither: 3, satin: 8 }

/** the orb family of each part of the day */
const familyAt = (hour: number) => (hour < 5 ? 'iris' : hour < 12 ? 'amber' : hour < 17 ? 'fjord' : hour < 20 ? 'clay' : 'iris')

const hex = (value: string): Rgb => {
  const n = parseInt(value.trim().slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)) as Rgb

/** Light tones only: the family's tint and soft tone, with a touch of its deep one for the nearest hill. */
function paletteOf(family: string): Rgb[] {
  const css = getComputedStyle(document.documentElement)
  const [tint, soft, deep] = [1, 2, 3].map((n) => hex(css.getPropertyValue(`--fam-${family}-${n}`)))
  return [mix(tint, [255, 255, 255], 0.35), tint, mix(tint, soft, 0.55), soft, mix(soft, deep, 0.5)]
}

/** Today's landscape behind the top of Início. Decoration only: it says nothing a reader needs. */
export function HeroBackdrop({ day, finish = 'satin' }: { day: string; finish?: Finish }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const palette = paletteOf(familyAt(new Date().getHours()))
    const draw = () => {
      const width = Math.max(1, Math.ceil(el.clientWidth / DOT[finish]))
      const height = Math.max(1, Math.ceil(el.clientHeight / DOT[finish]))
      if (el.width === width && el.height === height) return
      el.width = width
      el.height = height
      const image = ctx.createImageData(width, height)
      paint(image.data, width, height, palette, scene(seedOf(day), width / height), finish === 'satin')
      ctx.putImageData(image, 0, 0)
    }
    el.width = 0
    draw()
    const watch = new ResizeObserver(draw)
    watch.observe(el)
    return () => watch.disconnect()
  }, [day, finish])
  return (
    <div className={`hbackdrop hbackdrop--${finish}`} aria-hidden>
      <canvas ref={canvas} />
    </div>
  )
}
