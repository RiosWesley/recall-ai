// The record of sync passes kept in the database: when each ran, what it brought, what failed.
// Messages that arrive live between passes are counted in a run of their own ('conexao'), closed
// when the next pass starts, so every stored message belongs to exactly one run.
import type { Db } from '../db/open.ts'

export type SyncTrigger = 'abertura' | 'periodica' | 'manual' | 'conexao'

export interface SyncRun {
  id: number
  trigger: SyncTrigger
  startedAt: string
  finishedAt: string | null
  added: number
  merged: number
  chats: number
  error: string | null
}

const toRun = (r: Record<string, unknown>): SyncRun => ({
  id: r.id as number,
  trigger: r.trigger as SyncTrigger,
  startedAt: r.started_at as string,
  finishedAt: r.finished_at as string | null,
  added: r.added as number,
  merged: r.merged as number,
  chats: r.chats as number,
  error: r.error as string | null,
})

export function createRunLog(db: Db, now: () => Date = () => new Date()) {
  const iso = () => now().toISOString()
  const open = () => db.prepare('SELECT * FROM sync_runs WHERE finished_at IS NULL ORDER BY id DESC LIMIT 1').get() as Record<string, unknown> | undefined
  const finish = (id: number, error: string | null) => db.prepare('UPDATE sync_runs SET finished_at = ?, error = ? WHERE id = ?').run(iso(), error, id)
  const start = (trigger: SyncTrigger) => Number(db.prepare('INSERT INTO sync_runs (trigger, started_at) VALUES (?, ?)').run(trigger, iso()).lastInsertRowid)

  // a run left open by a crash or by closing the app is closed as it stood
  for (const r of db.prepare('SELECT id FROM sync_runs WHERE finished_at IS NULL').pluck().all() as number[]) finish(r, null)

  return {
    /** the run new messages count toward: the pass in progress, else the live one */
    current(): number {
      const r = open()
      return r ? (r.id as number) : start('conexao')
    },

    /** starts a pass, closing the live run that was collecting messages until now */
    begin(trigger: SyncTrigger): number {
      const r = open()
      if (r) finish(r.id as number, null)
      return start(trigger)
    },

    end(id: number, error: string | null = null) {
      finish(id, error)
    },

    count(id: number, added: number, merged: number, chats: number) {
      db.prepare('UPDATE sync_runs SET added = added + ?, merged = merged + ?, chats = chats + ? WHERE id = ?').run(added, merged, chats, id)
    },

    /** the last finished pass (not a live window) */
    lastPass(): SyncRun | null {
      const r = db.prepare("SELECT * FROM sync_runs WHERE trigger != 'conexao' AND finished_at IS NOT NULL ORDER BY id DESC LIMIT 1").get() as Record<string, unknown> | undefined
      return r ? toRun(r) : null
    },

    /** messages added after the last pass ended */
    addedSinceLastPass(): number {
      const last = this.lastPass()
      return db.prepare('SELECT coalesce(sum(added), 0) FROM sync_runs WHERE id > ?').pluck().get(last?.id ?? 0) as number
    },
  }
}

export type RunLog = ReturnType<typeof createRunLog>
