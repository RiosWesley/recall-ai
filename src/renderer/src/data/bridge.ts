import type { Bridge } from '../../../shared/ipc.ts'

declare global {
  interface Window {
    recall: Bridge
  }
}

/** The preload bridge: the only way the UI reaches data. */
export const recall = window.recall
