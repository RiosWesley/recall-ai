// Keeps the local servers: one chat model on the GPU at a time (8 GB of VRAM holds one well) and
// the small embedding model beside it. A different chat model waits for the requests in flight,
// then replaces the loaded one.
import { EngineError } from '../engine.ts'
import { serverKey, type LocalModel } from './catalog.ts'
import { installedRuntime, type InstalledRuntime } from './install.ts'
import { killOrphans, LlamaServer, type ServerOptions } from './server.ts'

export class LocalHost {
  private runtime: InstalledRuntime | null
  private opts: ServerOptions
  private chatServer: LlamaServer | null = null
  private embedServer: LlamaServer | null = null
  private inFlight = 0
  private drained: (() => void)[] = []
  private swap: Promise<void> | null = null
  private closed = false

  constructor(runtime: InstalledRuntime | null = installedRuntime(), opts: ServerOptions = {}) {
    this.runtime = runtime
    this.opts = opts
    killOrphans()
  }

  private need(): InstalledRuntime {
    if (!this.runtime) throw new EngineError('O motor local não está instalado (Ajustes > Motor de IA).', 'auth')
    return this.runtime
  }

  /** Runs `fn` against the server of `model`; the model stays loaded until `fn` settles. */
  async use<T>(model: LocalModel, fn: (base: string) => Promise<T>): Promise<T> {
    const lease = await this.lease(model)
    try {
      return await fn(lease.base)
    } finally {
      lease.release()
    }
  }

  /** For streams, which outlive one call: hold the model until `release`. */
  async lease(model: LocalModel): Promise<{ base: string; release: () => void }> {
    // engine-wide, not the item's fault: a media file in flight when the mode changed must not count a failed reading
    if (this.closed) throw new EngineError('O motor local foi desligado.', 'network')
    if (model.role === 'embed') {
      if (this.embedServer?.model.file !== model.file) {
        await this.embedServer?.stop()
        this.embedServer = new LlamaServer(this.need(), model, this.opts)
      }
      return { base: await this.embedServer.url(), release: () => {} }
    }
    for (;;) {
      if (this.swap) await this.swap
      // variants of one model (thinking or not) are the same file and the same server; the media variant adds a projector
      else if (this.chatServer && serverKey(this.chatServer.model) === serverKey(model)) break
      else if (this.inFlight > 0) await new Promise<void>((ok) => this.drained.push(ok))
      else this.swap = this.replace(model).finally(() => (this.swap = null))
    }
    this.inFlight++
    let released = false
    const release = () => {
      if (released) return
      released = true
      if (--this.inFlight === 0) this.drained.splice(0).forEach((ok) => ok())
    }
    try {
      return { base: await this.chatServer!.url(), release }
    } catch (err) {
      release()
      throw err
    }
  }

  private async replace(model: LocalModel) {
    await this.chatServer?.stop()
    this.chatServer = new LlamaServer(this.need(), model, this.opts)
  }

  /** The chat model loaded now, if any. */
  get loaded(): string | null {
    return this.chatServer?.running ? this.chatServer.model.id : null
  }

  /** Stops the servers for good: the app is closing. Calls after this fail instead of starting a server again. */
  async stop() {
    this.closed = true
    await Promise.all([this.chatServer?.stop(), this.embedServer?.stop()])
    this.chatServer = null
    this.embedServer = null
  }
}
