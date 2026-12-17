// One llama-server process: picks a free port, waits until the model is loaded, restarts after a
// crash (a few times), and dies with the app. The server listens on 127.0.0.1 only.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { EngineError } from '../engine.ts'
import type { LocalModel } from './catalog.ts'
import type { InstalledRuntime } from './install.ts'
import { modelPath, projectorPath } from './install.ts'
import { engineDir } from './paths.ts'

export interface ServerOptions {
  /** how long loading may take before giving up */
  loadTimeoutMs?: number
  /** restarts allowed after crashes within `crashWindowMs` */
  maxRestarts?: number
  crashWindowMs?: number
}

export function freePort(): Promise<number> {
  return new Promise((ok, fail) => {
    const s = createServer()
    s.unref()
    s.on('error', fail)
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port
      s.close(() => ok(port))
    })
  })
}

/** The command line for a model: context per slot times slots, every layer on the GPU that fits. */
export function serverArgs(model: LocalModel, file: string, port: number, mmproj?: string): string[] {
  const common = ['--model', file, '--host', '127.0.0.1', '--port', String(port), '--parallel', String(model.parallel), '--no-webui']
  if (model.role === 'embed')
    // an embedding input is processed in one physical batch, so the batch must hold the longest input
    return [...common, '--embeddings', '--ctx-size', String(model.ctxPerSlot * model.parallel), '--batch-size', String(model.ctxPerSlot), '--ubatch-size', String(model.ctxPerSlot)]
  // thinking is turned on or off per request (templateKwargs), so both variants of a model share one server
  const projector = mmproj ? ['--mmproj', mmproj] : []
  return [...common, ...projector, '--ctx-size', String(model.ctxPerSlot * model.parallel), '--jinja', '--flash-attn', 'on']
}

// ---- processes left behind by an app that was killed: found by pid file, stopped on the next start.
// Each entry keeps the pid of the app that started it, so a second Recall running at the same time
// keeps its servers: only a server whose app is gone is stopped.
const pidFile = () => join(engineDir(), 'servers.json')

/** A recorded server; `parent` is missing in files written before it was kept. */
export interface ServerRecord {
  pid: number
  parent?: number
}

const readRecords = (): ServerRecord[] => {
  try {
    const raw = JSON.parse(readFileSync(pidFile(), 'utf8')) as (number | ServerRecord)[]
    return raw.map((r) => (typeof r === 'number' ? { pid: r } : r)).filter((r) => Number.isInteger(r.pid))
  } catch {
    return []
  }
}
const writeRecords = (records: ServerRecord[]) => {
  mkdirSync(dirname(pidFile()), { recursive: true })
  writeFileSync(pidFile(), JSON.stringify(records))
}
const live = new Set<ChildProcess>()

/** Whether a process with this pid exists (signal 0 only checks). */
export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    // EPERM: it exists but belongs to someone else
    return (err as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/**
 * Splits the records into servers to stop (their app is gone) and servers to keep (their app still
 * runs, this one or another Recall). A record without a parent comes from an older version and is
 * treated as left behind, as that version did.
 */
export function splitOrphans(records: ServerRecord[], alive: (pid: number) => boolean): { stop: ServerRecord[]; keep: ServerRecord[] } {
  const stop: ServerRecord[] = []
  const keep: ServerRecord[] = []
  for (const r of records) (r.parent !== undefined && alive(r.parent) ? keep : stop).push(r)
  return { stop, keep }
}

/** Stops llama-server processes whose Recall is no longer running. */
export function killOrphans() {
  const { stop, keep } = splitOrphans(readRecords(), isAlive)
  for (const { pid } of stop) {
    try {
      // the pid may have been reused by another program since: only a llama-server is stopped
      const out = execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true })
      if (/llama-server\.exe/i.test(out)) process.kill(pid)
    } catch {
      // already gone
    }
  }
  writeRecords(keep)
}

// the children die with this process, also on a crash of the app's main code
process.once('exit', () => {
  for (const c of live) c.kill()
})

export class LlamaServer {
  readonly model: LocalModel
  private runtime: InstalledRuntime
  private opts: Required<ServerOptions>
  private child: ChildProcess | null = null
  private starting: Promise<string> | null = null
  private stopping = false
  private crashes: number[] = []
  private tail: string[] = []
  private base: string | null = null

  constructor(runtime: InstalledRuntime, model: LocalModel, opts: ServerOptions = {}) {
    this.runtime = runtime
    this.model = model
    this.opts = { loadTimeoutMs: 180_000, maxRestarts: 3, crashWindowMs: 10 * 60_000, ...opts }
  }

  /** The server's base URL, starting (or restarting) it when needed. */
  url(): Promise<string> {
    if (this.base && this.child && this.child.exitCode === null) return Promise.resolve(this.base)
    this.starting ??= this.start().finally(() => (this.starting = null))
    return this.starting
  }

  private async start(): Promise<string> {
    const recent = this.crashes.filter((t) => Date.now() - t < this.opts.crashWindowMs)
    if (recent.length > this.opts.maxRestarts)
      throw new EngineError(`O motor local parou ${recent.length} vezes em pouco tempo. ${this.lastError()}`, 'other')
    const file = modelPath(this.model)
    if (!existsSync(file)) throw new EngineError(`O modelo ${this.model.label} não está instalado (Ajustes > Motor de IA).`, 'auth')
    const projector = this.model.mmproj ? projectorPath(this.model) : undefined
    if (projector && !existsSync(projector)) throw new EngineError(`O leitor de áudio e imagem de ${this.model.label} não está instalado (Ajustes > Motor de IA).`, 'auth')
    const port = await freePort()
    this.stopping = false
    this.tail = []
    const child = spawn(this.runtime.server, serverArgs(this.model, file, port, projector), { cwd: dirname(this.runtime.server), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    this.child = child
    live.add(child)
    if (child.pid) writeRecords([...readRecords(), { pid: child.pid, parent: process.pid }])
    const keep = (b: Buffer) => {
      for (const line of b.toString('utf8').split(/\r?\n/)) if (line.trim()) this.tail = [...this.tail.slice(-30), line]
    }
    child.stdout!.on('data', keep)
    child.stderr!.on('data', keep)
    child.on('exit', () => {
      live.delete(child)
      writeRecords(readRecords().filter((r) => r.pid !== child.pid))
      if (this.child === child) this.base = null
      if (!this.stopping) this.crashes.push(Date.now())
    })
    const base = `http://127.0.0.1:${port}`
    await this.waitReady(base, child)
    this.base = base
    return base
  }

  private async waitReady(base: string, child: ChildProcess) {
    const until = Date.now() + this.opts.loadTimeoutMs
    while (Date.now() < until) {
      if (child.exitCode !== null) throw new EngineError(`O motor local não abriu ${this.model.label}. ${this.lastError()}`, 'other')
      try {
        const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2000) })
        if (r.ok) return
      } catch {
        // not listening yet
      }
      await new Promise((ok) => setTimeout(ok, 250))
    }
    child.kill()
    throw new EngineError(`O motor local demorou demais para abrir ${this.model.label}.`, 'other')
  }

  private lastError() {
    const line = [...this.tail].reverse().find((l) => /error|failed|out of memory/i.test(l))
    return line ? `Último erro: ${line.slice(0, 200)}` : ''
  }

  get running() {
    return !!this.child && this.child.exitCode === null
  }

  async stop() {
    const child = this.child
    this.stopping = true
    this.base = null
    this.child = null
    if (!child || child.exitCode !== null) return
    await new Promise<void>((ok) => {
      child.once('exit', () => ok())
      child.kill()
      setTimeout(ok, 5000).unref()
    })
  }
}
