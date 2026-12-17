// The app's one AI engine, built from the saved mode (nuvem, misto, local), the Gemini key and
// what of the local engine is installed. Rebuilt when any of those change; holds the one
// LocalHost (the llama-server processes) the app has. No Electron imports: index.ts wires it.
import type { Db } from '../core/db/open.ts'
import type { AiEngine } from '../core/ai/engine.ts'
import { createEngine, readEngineMode, saveEngineMode, type EngineMode } from '../core/ai/mode.ts'
import type { LocalHost } from '../core/ai/local/host.ts'
import { usageRecorder } from '../core/ai/usage.ts'
import { recover } from '../core/jobs/queue.ts'
import type { EngineStatus } from '../shared/api.ts'
import { missingFor, modelsFor, routesFor, waitingText, type Installed } from './engineRoutes.ts'

export interface HolderDeps {
  db: Db
  keys: { get(): string | null; source(): 'ambiente' | 'ajustes' | null; canStore(): boolean }
  /** what of the local engine is on disk now */
  installed(): Omit<Installed, 'hasKey'>
  makeHost(): LocalHost
  /** the engine changed (mode, key, local pieces): waiting work can be looked at again */
  onChange(): void
}

export function createEngineHolder(d: HolderDeps) {
  const record = usageRecorder(d.db)
  let host: LocalHost | null = null
  // a new host means engines built over the old one are stale
  let generation = 0
  let engine: AiEngine | null = null
  let builtFor: string | null = null

  const state = () => {
    const mode = readEngineMode(d.db)
    const key = d.keys.get()
    return { mode, key, missing: missingFor(mode, { ...d.installed(), hasKey: !!key }) }
  }

  /** Stops the local servers (frees the GPU); the next local call starts them again. */
  const releaseHost = async () => {
    const h = host
    host = null
    generation++
    await h?.stop()
  }

  /** Running AI work goes back to the queue: it stops after its current batch and resumes on the new engine. */
  const requeueRunning = () => recover(d.db)

  return {
    get(): AiEngine | null {
      const s = state()
      const sig = JSON.stringify([s.mode, s.key, s.missing, generation])
      if (sig !== builtFor) {
        engine = s.missing ? null : createEngine(s.mode, { geminiKey: s.key, record, host: () => (host ??= d.makeHost()) })
        builtFor = sig
      }
      return engine
    },

    status(): EngineStatus {
      const { mode, key, missing } = state()
      return {
        mode,
        configured: !missing,
        missing,
        waiting: waitingText(missing),
        hasKey: !!key,
        source: d.keys.source(),
        canStoreKey: d.keys.canStore(),
        models: modelsFor(mode),
        routes: routesFor(mode),
      }
    },

    /** What waiting jobs show while the engine cannot run. */
    waiting: () => waitingText(state().missing) ?? '',

    async setMode(mode: EngineMode) {
      if (mode === readEngineMode(d.db)) return
      saveEngineMode(d.db, mode)
      requeueRunning()
      // the old mode's servers hold GPU memory; the new engine starts what it needs on first use
      await releaseHost()
      d.onChange()
    },

    /** Before the local pieces change on disk (a server or model file in use cannot be replaced or deleted). */
    async beforeLocalChange() {
      requeueRunning()
      await releaseHost()
    },

    /** The key, the local pieces or something else the engine is built from changed. */
    changed() {
      d.onChange()
    },

    /** The app is closing. */
    stop: releaseHost,

    /** The chat model on the GPU now, for Ajustes. */
    loaded: () => host?.loaded ?? null,
  }
}

export type EngineHolder = ReturnType<typeof createEngineHolder>
