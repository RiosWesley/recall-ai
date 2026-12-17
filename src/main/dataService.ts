// Ajustes > Dados over IPC: where the data lives and how big it is, erasing what the AI generated,
// and "apagar tudo", which stops everything that holds a file, asks for the wipe and restarts the
// app; the next start finishes it before opening anything (core/wipe/wipe.ts).
import { localRoot } from '../core/ai/local/paths.ts'
import type { Db } from '../core/db/open.ts'
import { derivedCounts, wipeDerived } from '../core/wipe/derived.ts'
import { assertDataFolder, dataSizes } from '../core/wipe/folder.ts'
import { localEngineBytes } from '../core/wipe/localEngine.ts'
import { requestWipe, type WipeOptions } from '../core/wipe/wipe.ts'
import type { Api } from '../shared/api.ts'

export type DataChannels = 'data:usage' | 'data:wipeDerived' | 'data:wipeAll' | 'data:openFolder'
type Handlers = { [C in DataChannels]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> | Promise<ReturnType<Api[C]>> }

export interface DataDeps {
  db: Db
  userData: string
  /** waits for the job runner to put down its current batch */
  stopJobs(): Promise<void>
  startJobs(): void
  /** stops every holder of a file: jobs, downloads, the WhatsApp connection (logging it out) and the local servers */
  stopAll(): Promise<void>
  /** closes the database and starts the app again */
  restart(): void
  openFolder(path: string): void
  changed(): void
}

export function createDataHandlers(d: DataDeps): Handlers {
  let wiping = false
  return {
    'data:usage'() {
      return {
        folder: d.userData,
        ...dataSizes(d.userData),
        models: { folder: localRoot(), bytes: localEngineBytes() },
        derived: derivedCounts(d.db),
      }
    },

    async 'data:wipeDerived'() {
      await d.stopJobs()
      try {
        return wipeDerived(d.db)
      } finally {
        d.startJobs()
        d.changed()
      }
    },

    async 'data:wipeAll'(o: WipeOptions, confirmation: string) {
      // the screen asks for the word; checked again here so no other caller can skip it
      if (confirmation.trim().toUpperCase() !== 'APAGAR') throw new Error('Digite APAGAR para confirmar.')
      if (wiping) return
      wiping = true
      assertDataFolder(d.userData)
      await d.stopAll()
      requestWipe(d.userData, o)
      d.restart()
    },

    'data:openFolder'(which: 'dados' | 'modelos') {
      d.openFolder(which === 'modelos' ? localRoot() : d.userData)
    },
  }
}
