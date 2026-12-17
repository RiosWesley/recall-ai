// What this computer has, for the first-run recommendation: the NVIDIA card and its memory, RAM,
// and free disk where the local engine would go. Asked once; nvidia-smi takes a moment.
import { execFileSync } from 'node:child_process'
import { totalmem } from 'node:os'
import { freeBytes } from '../core/ai/local/download.ts'
import { localRoot } from '../core/ai/local/paths.ts'
import type { UiMachine } from '../shared/api.ts'

let card: { gpu: string | null; vramBytes: number | null } | null = null

function nvidia() {
  if (card) return card
  try {
    const out = execFileSync('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { encoding: 'utf8', timeout: 5000, windowsHide: true })
    const [name, mib] = out.split(/\r?\n/)[0].split(',').map((s) => s.trim())
    card = { gpu: name || null, vramBytes: Number(mib) > 0 ? Number(mib) * 1024 * 1024 : null }
  } catch {
    card = { gpu: null, vramBytes: null }
  }
  return card
}

export function machine(): UiMachine {
  return { ...nvidia(), ramBytes: totalmem(), freeBytes: freeBytes(localRoot()) }
}
