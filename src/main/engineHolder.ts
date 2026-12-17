// The app's one AI engine, built from the saved mode (economico, nuvem, misto, local), the keys and
// what of the local engine is installed. Rebuilt when any of those change; holds the one
// LocalHost (the llama-server processes) the app has. No Electron imports: index.ts wires it.
import type { Db } from '../core/db/open.ts'
import type { AiEngine } from '../core/ai/engine.ts'
import { createEngine, readEngineMode, saveEngineMode, settleEngineMode, type EngineMode } from '../core/ai/mode.ts'
import type { LocalHost } from '../core/ai/local/host.ts'
import { usageRecorder } from '../core/ai/usage.ts'
import { recover } from '../core/jobs/queue.ts'
import type { EngineStatus } from '../shared/api.ts'
import type { KeyProvider } from '../shared/engineModes.ts'
import { keyFor, mediaReaderInstalled, missingFor, modelsFor, routesFor, waitingText, type Installed } from './engineRoutes.ts'

/** What the holder needs of one provider's key store. */
interface Keys {
  get(): string | null
  source(): 'ambiente' | 'ajustes' | null
  canStore(): boolean
}

export interface HolderDeps {
  db: Db
  keys: Record<KeyProvider, Keys>
  /** what of the local engine is on disk now */
  installed(): Omit<Installed, 'keys'>
  makeHost(): LocalHost
  /** the engine changed (mode, key, local pieces): waiting work can be looked at again */
  onChange(): void
}

export function createEngineHolder(d: HolderDeps) {
  const record = usageRecorder(d.db)
  // a data folder from before the economical mode keeps running in the cloud
  settleEngineMode(d.db, !!d.keys.gemini.get())
  let host: LocalHost | null = null
  // a new host means engines built over the old one are stale
  let generation = 0
  let engine: AiEngine | null = null
  let builtFor: string | null = null

  const state = () => {
    const mode = readEngineMode(d.db)
    const gemini = d.keys.gemini.get()
    const openrouter = d.keys.openrouter.get()
    const have: Installed = { ...d.installed(), keys: { gemini: !!gemini, openrouter: !!openrouter } }
    return { mode, gemini, openrouter, have, missing: missingFor(mode, have) }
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
      const reader = mediaReaderInstalled(s.have)
      const sig = JSON.stringify([s.mode, s.gemini, s.openrouter, s.missing, reader, generation])
      if (sig !== builtFor) {
        engine = s.missing
          ? null
          : createEngine(s.mode, { geminiKey: s.gemini, openrouterKey: s.openrouter, mediaReader: reader, record, host: () => (host ??= d.makeHost()) })
        builtFor = sig
      }
      return engine
    },

    status(): EngineStatus {
      const { mode, have, missing } = state()
      const keys = {
        gemini: { has: have.keys.gemini, source: d.keys.gemini.source() },
        openrouter: { has: have.keys.openrouter, source: d.keys.openrouter.source() },
      }
      return {
        mode,
        configured: !missing,
        missing,
        waiting: waitingText(missing, mode),
        keyFor: keyFor(mode),
        keys,
        hasKey: keys.gemini.has,
        source: keys.gemini.source,
        canStoreKey: d.keys.gemini.canStore(),
        models: modelsFor(mode),
        routes: routesFor(mode, have),
      }
    },

    /** What waiting jobs show while the engine cannot run. */
    waiting: () => {
      const s = state()
      return waitingText(s.missing, s.mode) ?? ''
    },

    /** What the estimates need from the engine side: the reader and the Gemini key decide where media goes. */
    mediaSituation: () => {
      const s = state()
      return { reader: mediaReaderInstalled(s.have), geminiKey: s.have.keys.gemini }
    },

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
