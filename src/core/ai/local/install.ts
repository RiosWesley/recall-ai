// Installs and removes the pieces of the local engine: the llama.cpp server and the GGUF models.
// Everything goes under localRoot(); the app's data folder is never touched.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MODELS, RUNTIMES, modelById, type Backend, type LocalModel } from './catalog.ts'
import { download, type OnProgress } from './download.ts'
import { engineDir, modelsDir } from './paths.ts'
import { unzip } from './unzip.ts'

export interface InstalledRuntime {
  tag: string
  backend: Backend
  dir: string
  server: string
}

const currentFile = () => join(engineDir(), 'current.json')

export function installedRuntime(): InstalledRuntime | null {
  try {
    const r = JSON.parse(readFileSync(currentFile(), 'utf8')) as InstalledRuntime
    return existsSync(r.server) ? r : null
  } catch {
    return null
  }
}

/** CUDA when an NVIDIA driver answers, otherwise Vulkan (any recent GPU), which also runs without one. */
export function suggestedBackend(): Backend {
  try {
    execFileSync('nvidia-smi', ['-L'], { stdio: 'ignore', timeout: 5000, windowsHide: true })
    return 'cuda'
  } catch {
    return 'vulkan'
  }
}

export async function installRuntime(backend: Backend, onProgress?: OnProgress, signal?: AbortSignal): Promise<InstalledRuntime> {
  const build = RUNTIMES[backend]
  const dir = join(engineDir(), `${build.tag}-${backend}`)
  const downloads = join(engineDir(), 'downloads')
  for (const f of build.files) {
    const zip = join(downloads, f.name)
    await download(f, zip, `Motor local (${f.name})`, onProgress, signal)
    await unzip(zip, dir)
    rmSync(zip)
  }
  const server = findServer(dir)
  if (!server) throw new Error('O pacote do motor local não trouxe o llama-server.')
  const r: InstalledRuntime = { tag: build.tag, backend, dir, server }
  writeFileSync(currentFile(), JSON.stringify(r, null, 1))
  // builds of older releases are no longer used
  for (const d of readdirSync(engineDir())) if (/^b\d+-/.test(d) && !d.startsWith(`${build.tag}-`)) rmSync(join(engineDir(), d), { recursive: true, force: true })
  return r
}

function findServer(dir: string): string | null {
  for (const name of readdirSync(dir, { recursive: true }) as string[]) if (/(^|[\\/])llama-server\.exe$/i.test(name)) return join(dir, name)
  return null
}

export const modelPath = (m: LocalModel) => join(modelsDir(), m.file)
export const isModelInstalled = (m: LocalModel) => existsSync(modelPath(m)) && statSync(modelPath(m)).size === m.size

export async function installModel(id: string, onProgress?: OnProgress, signal?: AbortSignal): Promise<string> {
  const m = modelById(id)
  if (!m) throw new Error(`Modelo desconhecido: ${id}`)
  mkdirSync(modelsDir(), { recursive: true })
  await download(m, modelPath(m), m.label, onProgress, signal)
  return modelPath(m)
}

export function removeModel(id: string) {
  const m = modelById(id)
  if (!m) return
  rmSync(modelPath(m), { force: true })
  rmSync(`${modelPath(m)}.part`, { force: true })
}

/** What is on disk, for Ajustes. */
export function localStatus() {
  return {
    runtime: installedRuntime(),
    models: MODELS.map((m) => ({ id: m.id, label: m.label, role: m.role, size: m.size, installed: isModelInstalled(m) })),
  }
}
