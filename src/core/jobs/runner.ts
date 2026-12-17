// Runs queued jobs one at a time. Handlers check `shouldStop` between batches so a
// pause or shutdown never interrupts a transaction.
import type { Db } from '../db/open.ts'
import { EngineError, type AiEngine } from '../ai/engine.ts'
import { blockEngineJobs, claimNext, finish, setProgress, statusOf, type Job, type JobKind } from './queue.ts'

export interface JobContext {
  db: Db
  engine: AiEngine | null
  progress(done: number, total: number): void
  /** true when the job was paused or the runner is stopping: return and let it resume later */
  shouldStop(): boolean
}

export type Handler = (job: Job, ctx: JobContext) => Promise<void>

export const NO_KEY = 'Esperando a chave do Gemini (Ajustes > Motor de IA).'

export class JobRunner {
  private stopping = false
  private wake: (() => void) | null = null
  private loop: Promise<void> | null = null
  private db: Db
  private handlers: Record<JobKind, Handler>
  private getEngine: () => AiEngine | null
  private onChange: () => void
  private waitReason: () => string

  /** `waitReason` is what jobs that need the engine show while it cannot run (no key, local engine not installed). */
  constructor(db: Db, handlers: Record<JobKind, Handler>, getEngine: () => AiEngine | null, onChange: () => void = () => {}, waitReason: () => string = () => NO_KEY) {
    this.db = db
    this.handlers = handlers
    this.getEngine = getEngine
    this.onChange = onChange
    this.waitReason = waitReason
  }

  start() {
    if (this.loop) return
    this.stopping = false
    this.loop = this.run()
  }

  /** Waits for the current batch to commit. */
  async stop() {
    this.stopping = true
    this.kick()
    await this.loop
    this.loop = null
  }

  /** New work or a new key: look at the queue again now. */
  kick() {
    this.wake?.()
  }

  /** Runs until the queue has nothing it can do (tests, eval). */
  async drain() {
    while (await this.step());
  }

  private async run() {
    while (!this.stopping) {
      if (!(await this.step())) await new Promise<void>((r) => ((this.wake = r), setTimeout(r, 5000)))
    }
  }

  private async step(): Promise<boolean> {
    const engine = this.getEngine()
    if (!engine && blockEngineJobs(this.db, this.waitReason()).changes) this.onChange()
    const job = claimNext(this.db, !!engine)
    if (!job) return false
    this.onChange()
    const ctx: JobContext = {
      db: this.db,
      engine,
      progress: (done, total) => {
        setProgress(this.db, job.id, done, total)
        this.onChange()
      },
      shouldStop: () => this.stopping || statusOf(this.db, job.id) !== 'running',
    }
    try {
      await this.handlers[job.kind](job, ctx)
      if (this.stopping) {
        // shutting down mid-job: leave it running; recover() requeues it on the next start
      } else finish(this.db, job.id, 'done')
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err))
      finish(this.db, job.id, err instanceof EngineError && err.code === 'auth' ? 'blocked' : 'failed', e.message)
    }
    this.onChange()
    return true
  }
}
