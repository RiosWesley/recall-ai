// Ajustes > Aparência: theme, movement and photos, saved in the data folder. The theme is applied here
// too (nativeTheme), so the window, its background before the first paint and the renderer's
// prefers-color-scheme all follow the choice; the renderer applies the rest (lib/appearance.ts).
import { nativeTheme, type BrowserWindow } from 'electron'
import type { Db } from '../core/db/open.ts'
import type { Appearance } from '../shared/api.ts'

const KEY = 'aparencia'
const DEFAULTS: Appearance = { tema: 'sistema', movimento: 'sistema', fotos: true }
/** --canvas of each theme (tokens.css), shown before the page paints */
const CANVAS = { light: '#F5F5F3', dark: '#111214' }

/** A stored value that is not one of the choices falls back to the default, field by field. */
function valid(raw: Partial<Appearance>): Appearance {
  return {
    tema: raw.tema === 'claro' || raw.tema === 'escuro' ? raw.tema : DEFAULTS.tema,
    movimento: raw.movimento === 'reduzir' ? 'reduzir' : DEFAULTS.movimento,
    fotos: typeof raw.fotos === 'boolean' ? raw.fotos : DEFAULTS.fotos,
  }
}

export function createAppearance(db: Db, win: () => BrowserWindow | null) {
  const read = (): Appearance => {
    const v = db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(KEY) as string | undefined
    try {
      return valid(v ? (JSON.parse(v) as Partial<Appearance>) : {})
    } catch {
      return DEFAULTS
    }
  }

  const apply = (a: Appearance) => {
    nativeTheme.themeSource = a.tema === 'claro' ? 'light' : a.tema === 'escuro' ? 'dark' : 'system'
    win()?.setBackgroundColor(background())
  }

  const background = () => (nativeTheme.shouldUseDarkColors ? CANVAS.dark : CANVAS.light)

  apply(read())
  return {
    background,
    handlers: {
      'appearance:get': read,
      'appearance:set'(patch: Partial<Appearance>): Appearance {
        const next = valid({ ...read(), ...patch })
        db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(KEY, JSON.stringify(next))
        apply(next)
        return next
      },
    },
  }
}
