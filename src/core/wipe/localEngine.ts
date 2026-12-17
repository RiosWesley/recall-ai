// The local engine's downloads (llama.cpp builds, models, ffmpeg) live outside the data folder
// (core/ai/local/paths.ts). A wipe that does not keep them removes exactly these three folders.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { localRoot } from '../ai/local/paths.ts'
import { assertDataFolder, removeInside, sizeOf } from './folder.ts'

const PARTS = ['engine', 'models', 'tools']

export function localEngineBytes(): number {
  const root = localRoot()
  return existsSync(root) ? PARTS.reduce((n, p) => n + sizeOf(join(root, p)), 0) : 0
}

export function removeLocalEngine() {
  const root = localRoot()
  if (!existsSync(root)) return
  const dir = assertDataFolder(root)
  for (const p of PARTS) removeInside(dir, p)
}
