// The local engine as Ajustes sees it: what is installed, the GPU, free space, and one download
// at a time with progress and cancel. Errors come back as sentences a person can act on.
import { execFileSync } from 'node:child_process'
import { MODELS, RUNTIMES, modelById, type Backend, type LocalModel } from '../core/ai/local/catalog.ts'
import { freeBytes, type Progress } from '../core/ai/local/download.ts'
import { installedRuntime, installModel, installRuntime, isModelInstalled, removeModel } from '../core/ai/local/install.ts'
import { localRoot } from '../core/ai/local/paths.ts'
import { ENGINE_MODES } from '../core/ai/mode.ts'
import type { UiLocalPiece, UiLocalStatus, UiLocalTask } from '../shared/api.ts'
import { localModelsFor, type Installed } from './engineRoutes.ts'
import type { EngineHolder } from './engineHolder.ts'

/** What of the local engine is on disk now. */
export function installedPieces(): Omit<Installed, 'hasKey'> {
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

// CUDA when an NVIDIA card answers (5x faster than Vulkan on the measured card), else Vulkan, which runs on most GPUs
const suggested = (): Backend => (gpuName() ? 'cuda' : 'vulkan')
const runtimeSize = (b: Backend) => RUNTIMES[b].files.reduce((n, f) => n + f.size, 0)
const BACKEND_NAME: Record<Backend, string> = { cuda: 'CUDA', vulkan: 'Vulkan', cpu: 'só processador' }

const ROLE: Record<LocalModel['role'], string> = {
  chat: 'Lê as conversas e escreve as respostas',
  embed: 'Busca por significado',
}

/** One entry per model file: the thinking variant of a model is the same download. */
const modelFiles = () => MODELS.filter((m, i) => MODELS.findIndex((o) => o.file === m.file) === i)

const neededBy = (m: LocalModel) => ENGINE_MODES.filter((mode) => localModelsFor(mode).some((id) => modelById(id)?.file === m.file))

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
      neededBy: ['misto', 'local'],
      role: 'Roda os modelos neste computador',
      backend: r?.backend ?? null,
      suggested: suggested(),
    }
  }

  const modelPiece = (m: LocalModel): UiLocalPiece => ({ id: m.id, label: m.label, size: m.size, installed: isModelInstalled(m), neededBy: neededBy(m), role: ROLE[m.role] })

  const status = (): UiLocalStatus => ({
    runtime: runtimePiece(),
    models: modelFiles().map(modelPiece),
    gpu: gpuName(),
    freeBytes: freeBytes(localRoot()),
    loaded: d.holder.loaded(),
    task: task?.t ?? null,
  })

  return {
    status,

    async install(target: string): Promise<UiLocalStatus> {
      if (task) throw new Error('Já há um download em andamento. Espere terminar ou cancele.')
      const model = target === 'runtime' ? null : modelById(target)
      if (target !== 'runtime' && !model) throw new Error('Esse modelo não existe no catálogo do Recall.')
      const label = model ? model.label : 'o motor local'
      const backend = suggested()
      const total = model ? model.size : runtimeSize(backend)
      const abort = new AbortController()
      task = { t: { target, label: model?.label ?? 'Motor local', done: 0, total }, abort }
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
