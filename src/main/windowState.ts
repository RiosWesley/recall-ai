// The window opens where it was closed: size, place and maximized, kept in janela.json next to the
// database. A place that no longer fits any screen (a monitor was unplugged) falls back to centred.
import { screen, type BrowserWindow, type Rectangle } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'

interface Saved {
  bounds: Rectangle
  maximized: boolean
}

const DEFAULT = { width: 1280, height: 820 }

function read(file: string): Saved | null {
  try {
    const s = JSON.parse(readFileSync(file, 'utf8')) as Saved
    const b = s.bounds
    return [b.x, b.y, b.width, b.height].every(Number.isFinite) ? s : null
  } catch {
    return null
  }
}

/** At least a corner of the title bar lands on some screen, so the window can be grabbed. */
function visible(b: Rectangle) {
  return screen.getAllDisplays().some(({ workArea: a }) => b.x + 100 > a.x && b.x < a.x + a.width - 100 && b.y >= a.y - 10 && b.y < a.y + a.height - 50)
}

export function windowState(file: string, min: { width: number; height: number }) {
  const saved = read(file)
  const fits = saved && visible(saved.bounds)
  return {
    /** Size and place for the BrowserWindow options. */
    bounds: fits
      ? { x: saved.bounds.x, y: saved.bounds.y, width: Math.max(min.width, saved.bounds.width), height: Math.max(min.height, saved.bounds.height) }
      : DEFAULT,
    maximized: !!saved?.maximized,
    /** Saves the normal (not maximized) bounds and the maximized flag when the window closes. */
    track(win: BrowserWindow) {
      win.on('close', () => {
        const state: Saved = { bounds: win.getNormalBounds(), maximized: win.isMaximized() }
        try {
          writeFileSync(file, JSON.stringify(state))
        } catch {
          // a read-only data folder only costs the remembered place
        }
      })
    },
  }
}
