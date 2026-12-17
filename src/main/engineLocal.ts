// The local engine as Ajustes sees it: what is installed, the GPU, free space, and one download
// at a time with progress and cancel. Errors come back as sentences a person can act on.
import { execFileSync } from 'node:child_process'
import { FFMPEG, MODELS, RUNTIMES, modelById, serverKey, type Backend, type LocalModel } from '../core/ai/local/catalog.ts'
import { freeBytes, type Progress } from '../core/ai/local/download.ts'
import { installedFfmpeg, installFfmpeg, installedRuntime, installModel, installRuntime, isModelInstalled, removeModel } from '../core/ai/local/install.ts'
import { localRoot } from '../core/ai/local/paths.ts'
import { ENGINE_MODES } from '../core/ai/mode.ts'
import type { UiLocalPiece, UiLocalStatus, UiLocalTask } from '../shared/api.ts'
import { localMediaFor, localModelsFor, type Installed } from './engineRoutes.ts'
import type { EngineHolder } from './engineHolder.ts'

/** What of the local engine is on disk now. */
export function installedPieces(): Omit<Installed, 'keys'> {
  return { runtime: !!installedRuntime(), models: new Set(MODELS.filter(isModelInstalled).map((m) => m.id)) }
}

let gpu: { name: string | null } | null = null
/** The NVIDIA card, asked once: nvidia-smi takes a moment and the card does not change while the app runs. */
export function gpuName(): string | null {
  if (!gpu) {
    try {
      const out = execFileSync('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader'], { encoding: 'utf8', timeout: 5000, windowsHide: true })
      gpu = { name: out.split(/\r?\n/)[0].trim() || null }
    } catch {
      gpu = { name: null }
    }
  }
  return gpu.name
}

let systemFfmpeg: boolean | null = null
/** An ffmpeg on PATH, asked once; the local media reader uses it when the app has no copy of its own (ffmpeg.ts). */
function ffmpegOnPath(): boolean {
  if (systemFfmpeg === null) {
    try {
      execFileSync('ffmpeg', ['-version'], { stdio: 'ignore', timeout: 5000, windowsHide: true })
      systemFfmpeg = true
    } catch {
      systemFfmpeg = false
    }
  }
  return systemFfmpeg
}

// CUDA when an NVIDIA card answers (5x faster than Vulkan on the measured card), else Vulkan, which runs on most GPUs
const suggested = (): Backend => (gpuName() ? 'cuda' : 'vulkan')
const runtimeSize = (b: Backend) => RUNTIMES[b].files.reduce((n, f) => n + f.size, 0)
const BACKEND_NAME: Record<Backend, string> = { cuda: 'CUDA', vulkan: 'Vulkan', cpu: 'só processador' }

const roleOf = (m: LocalModel) => (m.mmproj ? 'Lê áudios, fotos e vídeos (opcional)' : m.role === 'embed' ? 'Busca por significado' : 'Lê as conversas e escreve as respostas')

/** One entry per download: the thinking variant is the same file; the media variant adds its projector. */
const modelFiles = () => MODELS.filter((m, i) => MODELS.findIndex((o) => serverKey(o) === serverKey(m)) === i)

const neededBy = (m: LocalModel) =>
  ENGINE_MODES.filter((mode) => (m.mmproj ? localMediaFor(mode) === m.id : localModelsFor(mode).some((id) => serverKey(modelById(id)!) === serverKey(m))))

/** What a download still costs: the media variant shares the model file and only adds its projector. */
function sizeLeft(m: LocalModel) {
  if (!m.mmproj) return m.size
  const base = MODELS.find((o) => o.file === m.file && !o.mmproj)
  return m.mmproj.size + (base && isModelInstalled(base) ? 0 : m.size)
}

function readable(err: unknown, label: string, cancelled: boolean): string {
  if (cancelled) return 'Download cancelado. O que já veio fica guardado e o próximo download continua dali.'
  const message = err instanceof Error ? err.message : String(err)
  // the install code already speaks Portuguese for what it checks itself
  if (/^(Espaço insuficiente|Falha ao baixar|O arquivo de|O pacote do motor)/.test(message)) return message
  const cause = (err as { cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code ?? ''
  if (/fetch failed|network|ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|terminated/i.test(`${message} ${cause}`))
    return `Sem conexão para baixar ${label}. Confira a internet e tente de novo; o download continua de onde parou.`
  if (/EBUSY|EPERM/.test(`${message} ${cause}`)) return `${label} está em uso por outro programa. Feche-o e tente de novo.`
  return `Não foi possível instalar ${label}: ${message}`
}

export function createLocalService(d: { holder: EngineHolder; progress(t: UiLocalTask): void; changed(): void }) {
  let task: { t: UiLocalTask; abort: AbortController } | null = null

  const runtimePiece = (): UiLocalStatus['runtime'] => {
    const r = installedRuntime()
    const backend = r?.backend ?? suggested()
    return {
      id: 'runtime',
      label: `Motor local (llama.cpp, ${BACKEND_NAME[backend]})`,
      size: runtimeSize(backend),
      installed: !!r,
      neededBy: ENGINE_MODES.filter((mode) => localModelsFor(mode).length > 0),
      role: 'Roda os modelos neste computador',
      backend: r?.backend ?? null,
      suggested: suggested(),
    }
  }

  const modelPiece = (m: LocalModel): UiLocalPiece => ({
    id: m.id,
    label: m.label,
    size: sizeLeft(m),
    installed: isModelInstalled(m),
    neededBy: neededBy(m),
    role: roleOf(m),
    ...(m.mmproj ? { optional: true } : {}),
  })

  // audio and video go through ffmpeg on this computer; one on PATH works as well, so it counts as there
  const ffmpegPiece = (): UiLocalPiece => {
    const own = !!installedFfmpeg()
    const system = !own && ffmpegOnPath()
    return {
      id: 'ffmpeg',
      label: 'ffmpeg',
      size: FFMPEG.size,
      installed: own || system,
      ...(system ? { system: true } : {}),
      neededBy: ENGINE_MODES.filter((mode) => localMediaFor(mode)),
      role: 'Prepara áudios e vídeos para o leitor local (opcional)',
      optional: true,
    }
  }

  const status = (): UiLocalStatus => ({
    runtime: runtimePiece(),
    models: [...modelFiles().map(modelPiece), ffmpegPiece()],
    gpu: gpuName(),
    freeBytes: freeBytes(localRoot()),
    loaded: d.holder.loaded(),
    task: task?.t ?? null,
  })

  return {
    status,

    async install(target: string): Promise<UiLocalStatus> {
      if (task) throw new Error('Já há um download em andamento. Espere terminar ou cancele.')
      const model = target === 'runtime' || target === 'ffmpeg' ? null : modelById(target)
      if (target !== 'runtime' && target !== 'ffmpeg' && !model) throw new Error('Esse modelo não existe no catálogo do Recall.')
      const label = model ? model.label : target === 'ffmpeg' ? 'o ffmpeg' : 'o motor local'
      const backend = suggested()
      const total = model ? sizeLeft(model) : target === 'ffmpeg' ? FFMPEG.size : runtimeSize(backend)
      const abort = new AbortController()
      task = { t: { target, label: model?.label ?? (target === 'ffmpeg' ? 'ffmpeg' : 'Motor local'), done: 0, total }, abort }
      d.changed()
      // the runtime comes in several files: progress is shown over all of them
      let offset = 0
      let current = ''
      let currentTotal = 0
      const onProgress = (p: Progress) => {
        if (p.label !== current) ((offset += current ? currentTotal : 0), (current = p.label), (currentTotal = p.total))
        if (!task) return
        task.t = { ...task.t, done: Math.min(total, offset + p.done) }
        d.progress(task.t)
      }
      try {
        if (model) await installModel(model.id, onProgress, abort.signal)
        else if (target === 'ffmpeg') await installFfmpeg(onProgress, abort.signal)
        else {
          // a server in use cannot be replaced
          await d.holder.beforeLocalChange()
          await installRuntime(backend, onProgress, abort.signal)
        }
      } catch (err) {
        throw new Error(readable(err, label, abort.signal.aborted))
      } finally {
        task = null
        d.holder.changed()
        d.changed()
      }
      return status()
    },

    cancel() {
      task?.abort.abort()
    },

    async remove(target: string): Promise<UiLocalStatus> {
      const model = modelById(target)
      if (!model) throw new Error('Só os modelos podem ser removidos por aqui.')
      if (task?.t.target === target) throw new Error('Esse modelo está sendo baixado. Cancele o download antes.')
      // the server holding the file must let go of it first
      await d.holder.beforeLocalChange()
      try {
        removeModel(model.id)
      } catch (err) {
        throw new Error(readable(err, model.label, false).replace('Não foi possível instalar', 'Não foi possível remover'))
      } finally {
        d.holder.changed()
        d.changed()
      }
      return status()
    },
  }
}

export type LocalService = ReturnType<typeof createLocalService>
