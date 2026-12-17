// The parts of the app's data folder, by name, and how big each one is. Deleting goes only through
// the names listed here, inside a folder that passed `assertDataFolder`: nothing else is ever touched.
import { existsSync, lstatSync, readdirSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, parse, relative, resolve } from 'node:path'

/** The database and its journal, plus the cache eval/real.ts keeps beside it. */
export const DB_FILES = ['recall.db', 'recall.db-wal', 'recall.db-shm', 'recall-eval-cache.db', 'recall-eval-cache.db-wal', 'recall-eval-cache.db-shm']
/** Audio, photos and videos of the chats (core/media/store.ts). */
export const MEDIA_DIR = 'midia'
/** The WhatsApp connection: the session, what it learned and the profile photos (core/sync). */
export const WHATSAPP_DIR = 'whatsapp'
export const PHOTOS_DIR = join(WHATSAPP_DIR, 'fotos')

/** Bytes under a path, links not followed; 0 when it does not exist. */
export function sizeOf(path: string): number {
  let st
  try {
    st = lstatSync(path)
  } catch {
    return 0
  }
  if (!st.isDirectory()) return st.size
  let total = 0
  for (const name of readdirSync(path)) total += sizeOf(join(path, name))
  return total
}

export interface DataSizes {
  /** the database (conversations, people, facts, answers, settings) */
  db: number
  media: number
  photos: number
  /** the WhatsApp session and what the connection keeps, without the photos */
  whatsapp: number
}

export function dataSizes(folder: string): DataSizes {
  const photos = sizeOf(join(folder, PHOTOS_DIR))
  return {
    db: DB_FILES.reduce((n, f) => n + sizeOf(join(folder, f)), 0),
    media: sizeOf(join(folder, MEDIA_DIR)),
    photos,
    whatsapp: Math.max(0, sizeOf(join(folder, WHATSAPP_DIR)) - photos),
  }
}

/**
 * Refuses a folder that cannot be the app's own: relative, a drive root, the user's home or a
 * folder above it. Every delete checks this first, so a bad setting can never reach other files.
 */
export function assertDataFolder(folder: string): string {
  if (!folder || !isAbsolute(folder)) throw new Error(`Pasta de dados inválida: ${folder}`)
  const abs = resolve(folder)
  if (abs === parse(abs).root) throw new Error(`Pasta de dados inválida (raiz do disco): ${abs}`)
  const home = resolve(homedir())
  const up = relative(abs, home)
  if (up === '' || (!up.startsWith('..') && !isAbsolute(up))) throw new Error(`Pasta de dados inválida (contém a pasta do usuário): ${abs}`)
  return abs
}

/** `name` resolved inside `folder`, or an error when it would leave it. */
export function inside(folder: string, name: string): string {
  const target = resolve(folder, name)
  const rel = relative(folder, target)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error(`Caminho fora da pasta de dados: ${name}`)
  return target
}

const sleepSync = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/**
 * Deletes one entry inside the folder. Windows keeps a file locked for a moment after the process
 * that held it closes it (antivirus, indexer): busy files are tried again for a few seconds.
 */
export function removeInside(folder: string, name: string) {
  const target = inside(folder, name)
  if (!existsSync(target) && !existsSync(dirname(target))) return
  for (let attempt = 0; ; attempt++) {
    try {
      rmSync(target, { recursive: true, force: true })
      return
    } catch (err) {
      const code = (err as { code?: string }).code
      if (attempt >= 20 || (code !== 'EBUSY' && code !== 'EPERM' && code !== 'ENOTEMPTY')) throw err
      sleepSync(250)
    }
  }
}
