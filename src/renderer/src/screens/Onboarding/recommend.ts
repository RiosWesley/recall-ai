// Which way of running the AI suits this computer, for the first-run choice. The suggested mode
// (shared/engineModes.ts) comes first when its downloads fit; the local mode is offered as a good
// choice only with an NVIDIA card that holds its model (measured on 8 GB, docs/motor-local.md).
import type { EngineMode, UiMachine } from '../../../../shared/api.ts'
import type { ModeInfo } from '../../../../shared/engineModes.ts'

/** The downloads leave this much free, as the installer requires (core/ai/local/download.ts). */
const RESERVE = 2e9
/** The local chat model and its context fit in this much video memory; the measured card had 8 GB. */
export const LOCAL_VRAM = 7.5 * 2 ** 30

export interface ModeFit {
  info: ModeInfo
  /** recomendado: the one to pick; bom: works well here; fraco: would struggle or does not fit */
  fit: 'recomendado' | 'bom' | 'fraco'
  /** why, about this computer, as a short label; null when there is nothing to say */
  why: string | null
}


/**
 * The modes in the order to show them: the recommended one first, then what works here, then what
 * would struggle, each with the reason. `need` is what each mode still has to download, in bytes.
 */
export function rankModes(modes: ModeInfo[], m: UiMachine, need: Record<EngineMode, number>): ModeFit[] {
  const fits = (mode: EngineMode) => need[mode] === 0 || m.freeBytes - need[mode] >= RESERVE

  const judge = (info: ModeInfo): Omit<ModeFit, 'fit'> & { ok: boolean } => {
    if (!fits(info.mode)) return { info, ok: false, why: 'Falta espaço no disco' }
    if (info.needs.downloads !== 'tudo') return { info, ok: true, why: null }
    if (!m.gpu) return { info, ok: false, why: 'Lento sem placa NVIDIA' }
    if (m.vramBytes !== null && m.vramBytes < LOCAL_VRAM)
      return { info, ok: false, why: 'Pouca memória de vídeo' }
    return { info, ok: true, why: 'Roda bem nesta placa' }
  }

  const judged = modes.map(judge)
  // the suggested mode when it fits here, else the first that needs nothing downloaded
  const pick = judged.find((j) => j.ok && j.info.recommended) ?? judged.find((j) => j.ok && j.info.needs.downloads === 'nada') ?? judged.find((j) => j.ok) ?? judged[0]
  const rest = judged.filter((j) => j !== pick)
  return [pick, ...rest.filter((j) => j.ok), ...rest.filter((j) => !j.ok)].map(({ info, ok, why }) => ({
    info,
    why,
    fit: info === pick.info ? 'recomendado' : ok ? 'bom' : 'fraco',
  }))
}
