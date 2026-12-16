import type { Moment } from '../LinhaDoTempo/moments'

/** The cluster is drawn in a 640×540 box (orbs and necks share these units); it scales with its column. */
export const BOX = { w: 640, h: 540 }

export interface Slot {
  x: number
  y: number
  /** diameter */
  d: number
}

/**
 * Slots, largest first: the first holds the memory of the day and overlaps its
 * neighbours from in front; the others sit a few units apart, close enough for
 * liquid to join them. The leftmost slot runs past the box, so the cluster
 * bleeds off its column.
 */
export const slots: Slot[] = [
  { x: 300, y: 270, d: 250 },
  { x: 449, y: 160, d: 170 },
  { x: 153, y: 169, d: 150 },
  { x: 456, y: 362, d: 140 },
  { x: 171, y: 380, d: 128 },
  { x: 44, y: 279, d: 120 },
  { x: 318, y: 431, d: 96 },
  { x: 272, y: 93, d: 100 },
  { x: 553, y: 263, d: 96 },
]

/** How close two orbs must be (gap in box units) for a shared person to join them. */
const JOIN_GAP = 40

/** Pairs of neighbouring slots whose moments share someone: liquid only where the data relates them. */
export function joins(items: Moment[]): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = slots[i]
      const b = slots[j]
      const gap = Math.hypot(a.x - b.x, a.y - b.y) - (a.d + b.d) / 2
      if (gap < JOIN_GAP && items[i].personIds.some((p) => items[j].personIds.includes(p))) out.push([i, j])
    }
  }
  return out
}

/** Neck pinch for two touching memories: a broad meniscus, so they read as one body of liquid. */
export const joinWidth = (a: Slot, b: Slot) => Math.min(a.d, b.d) * 0.16
