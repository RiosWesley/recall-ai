// Installs and removes the pieces of the local engine: the llama.cpp server and the GGUF models.
// Everything goes under localRoot(); the app's data folder is never touched.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { FFMPEG, MODELS, RUNTIMES, modelById, type Backend, type LocalModel } from './catalog.ts'
import { download, type OnProgress } from './download.ts'
import { engineDir, localRoot, modelsDir } from './paths.ts'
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
/** The projector file of a model that reads audio and images. */
export const projectorPath = (m: LocalModel) => join(modelsDir(), m.mmproj!.file)
const complete = (path: string, size: number) => existsSync(path) && statSync(path).size === size
export const isModelInstalled = (m: LocalModel) => complete(modelPath(m), m.size) && (!m.mmproj || complete(projectorPath(m), m.mmproj.size))

export async function installModel(id: string, onProgress?: OnProgress, signal?: AbortSignal): Promise<string> {
  const m = modelById(id)
  if (!m) throw new Error(`Modelo desconhecido: ${id}`)
  mkdirSync(modelsDir(), { recursive: true })
  await download(m, modelPath(m), m.label, onProgress, signal)
  if (m.mmproj) await download(m.mmproj, projectorPath(m), `${m.label}: leitor de áudio e imagem`, onProgress, signal)
  return modelPath(m)
}

export function removeModel(id: string) {
  const m = modelById(id)
  if (!m) return
  // the media variant shares the model file with the text model: removing it removes only its projector
  const path = m.mmproj ? projectorPath(m) : modelPath(m)
  rmSync(path, { force: true })
  rmSync(`${path}.part`, { force: true })
}

const ffmpegDir = () => join(localRoot(), 'tools', `ffmpeg-${FFMPEG.version}`)

/** The ffmpeg the app installed, or null. The local media reader needs it (src/core/media/ffmpeg.ts). */
export function installedFfmpeg(): string | null {
  const exe = join(ffmpegDir(), 'ffmpeg.exe')
  return existsSync(exe) ? exe : null
}

/** Downloads ffmpeg (about 120 MB, 2 executables kept: ffmpeg and ffprobe). */
export async function installFfmpeg(onProgress?: OnProgress, signal?: AbortSignal): Promise<string> {
  const zip = join(engineDir(), 'downloads', FFMPEG.name)
  await download(FFMPEG, zip, 'ffmpeg', onProgress, signal)
  const tmp = `${ffmpegDir()}.tmp`
  rmSync(tmp, { recursive: true, force: true })
  const files = await unzip(zip, tmp)
  mkdirSync(ffmpegDir(), { recursive: true })
  for (const exe of ['ffmpeg.exe', 'ffprobe.exe']) {
    const found = files.find((f) => basename(f).toLowerCase() === exe)
    if (!found) throw new Error(`O pacote do ffmpeg não trouxe ${exe}.`)
    renameSync(found, join(ffmpegDir(), exe))
  }
  rmSync(tmp, { recursive: true, force: true })
  rmSync(zip)
  return join(ffmpegDir(), 'ffmpeg.exe')
}

/** What is on disk, for Ajustes. */
export function localStatus() {
  return {
    runtime: installedRuntime(),
    /** ffmpeg for the local media reader: the app's own, else null (one on PATH also works) */
    ffmpeg: installedFfmpeg(),
    models: MODELS.map((m) => ({ id: m.id, label: m.label, role: m.role, size: m.size, installed: isModelInstalled(m) })),
  }
}
