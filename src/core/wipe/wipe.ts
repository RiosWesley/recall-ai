// "Apagar tudo e começar do zero" (Ajustes > Dados). The app writes a request file and restarts;
// the next start finishes the wipe before anything opens the database, the media or the WhatsApp
// session, so no file is held open (Windows will not delete a file in use). A wipe cut short (power,
// a locked file) is finished on the start after. The database is recreated, not emptied table by
// table: nothing derived can survive, and the new file has the current schema.
import Database from 'better-sqlite3'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openDb } from '../db/open.ts'
import { DB_FILES, MEDIA_DIR, WHATSAPP_DIR, assertDataFolder, inside, removeInside } from './folder.ts'
import { ONBOARDING_SETTING, freshOnboarding } from '../onboarding/state.ts'

export interface WipeOptions {
  /** the saved API keys and the engine mode */
  keepKeys: boolean
  /** theme, movement and photos */
  keepAppearance: boolean
  /** the local engine and its downloaded models (outside the data folder) */
  keepModels: boolean
}

export const KEEP_EVERYTHING_OPTIONAL: WipeOptions = { keepKeys: true, keepAppearance: true, keepModels: true }

const REQUEST_FILE = 'apagar-tudo.json'

/** Settings that are the engine's configuration: keys (saved encrypted), the mode and engine choices. */
const isEngineSetting = (key: string) => /\.key\.encrypted$/.test(key) || key.startsWith('engine.') || key.startsWith('openrouter.')
const isAppearanceSetting = (key: string) => key === 'aparencia'

/** The settings rows a wipe carries into the new database. */
export function keptSettings(rows: { key: string; value: string }[], o: WipeOptions) {
  return rows.filter((r) => (o.keepKeys && isEngineSetting(r.key)) || (o.keepAppearance && isAppearanceSetting(r.key)))
}

/** Asks for a wipe on the next start. */
export function requestWipe(folder: string, o: WipeOptions) {
  const dir = assertDataFolder(folder)
  const clean: WipeOptions = { keepKeys: o.keepKeys !== false, keepAppearance: o.keepAppearance !== false, keepModels: o.keepModels !== false }
  writeFileSync(inside(dir, REQUEST_FILE), JSON.stringify({ ...clean, at: new Date().toISOString() }))
}

/** The wipe asked for and not finished yet, if any. */
export function pendingWipe(folder: string): WipeOptions | null {
  const file = join(folder, REQUEST_FILE)
  if (!existsSync(file)) return null
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<WipeOptions>
    // anything unreadable keeps what is optional: deleting less is the safe side
    return { keepKeys: raw.keepKeys !== false, keepAppearance: raw.keepAppearance !== false, keepModels: raw.keepModels !== false }
  } catch {
    return { ...KEEP_EVERYTHING_OPTIONAL }
  }
}

function readSettings(dbFile: string): { key: string; value: string }[] {
  if (!existsSync(dbFile)) return []
  const db = new Database(dbFile, { readonly: true, fileMustExist: true })
  try {
    return db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
  } catch {
    return []
  } finally {
    db.close()
  }
}

export interface WipeDeps {
  /** removes the local engine and its models (outside the data folder); called only when the request says so */
  removeModels?: () => void
}

/** The empty database the wipe leaves, built beside the old one before anything is deleted. */
const NEXT_DB = 'recall-novo.db'

function buildNext(dir: string, keep: { key: string; value: string }[]) {
  removeInside(dir, NEXT_DB)
  const db = openDb(inside(dir, NEXT_DB))
  try {
    const put = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value')
    db.transaction(() => {
      for (const r of keep) put.run(r.key, r.value)
      put.run(ONBOARDING_SETTING, JSON.stringify(freshOnboarding()))
    })()
    // one file, no journal beside it, so it can be renamed into place
    db.pragma('journal_mode = DELETE')
  } finally {
    db.close()
  }
}

/**
 * Finishes a requested wipe: deletes the database, the media, the photos and the WhatsApp session,
 * leaves an empty database holding only the settings the person chose to keep, and marks the first
 * run as pending. Returns what was done, or null when nothing was asked. Call before opening anything.
 * Safe to run again after an interruption at any point: the new database is complete before the old
 * one goes, and it is what a second run starts from.
 */
export function completeWipe(folder: string, deps: WipeDeps = {}): WipeOptions | null {
  const dir = assertDataFolder(folder)
  const o = pendingWipe(dir)
  if (!o) return null
  const dbFile = inside(dir, 'recall.db')
  const next = inside(dir, NEXT_DB)
  if (existsSync(dbFile) || !existsSync(next)) buildNext(dir, keptSettings(readSettings(dbFile), o))
  for (const name of [...DB_FILES, MEDIA_DIR, WHATSAPP_DIR]) removeInside(dir, name)
  if (!o.keepModels) deps.removeModels?.()
  renameSync(next, dbFile)
  removeInside(dir, REQUEST_FILE)
  return o
}
