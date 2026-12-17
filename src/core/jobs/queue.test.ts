import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, type Db } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { enqueueForChat, handlers, syncJobs } from '../indexing/handlers.ts'
import { claimNext, enqueue, listJobs, pause, recover, retry, unblock } from './queue.ts'
import { JobRunner } from './runner.ts'
import { createFakeEngine } from '../../../eval/fakeEngine.ts'

function setup() {
  const db = openDb(':memory:')
  const lines = Array.from({ length: 2500 }, (_, i) => {
    const day = String(1 + Math.floor(i / 100)).padStart(2, '0')
    return `${day}/03/2024 ${String(8 + (i % 12)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')} - ${i % 2 ? 'Ana' : 'Bia'}: mensagem número ${i} sobre o assunto ${i % 7}`
  })
  const { chatId } = commitImport(db, fromSource({ fileName: 'x.txt', text: lines.join('\n'), chatName: 'Teste', mediaCount: 0 }), { selfName: 'Ana' })
  enqueueForChat(db, chatId)
  return { db, chatId }
}

const count = (db: Db, sql: string) => db.prepare(sql).pluck().get() as number
const statuses = (db: Db) => Object.fromEntries(listJobs(db).map((j) => [j.kind, j.status]))

test('enqueue is idempotent; finished jobs requeue, paused ones stay paused', () => {
  const { db, chatId } = setup()
  enqueue(db, 'index', chatId, 1)
  assert.equal(listJobs(db).length, 6)
  const embedJob = listJobs(db).find((j) => j.kind === 'embed')!
  pause(db, embedJob.id)
  enqueue(db, 'embed', chatId, 1)
  assert.equal(statuses(db).embed, 'paused')
})

test('a job interrupted between batches resumes after restart without duplicating rows', async () => {
  const { db } = setup()
  // first run: the process dies after the first committed FTS batch, leaving the job 'running'
  const job = claimNext(db, false)!
  assert.equal(job.kind, 'index')
  let batches = 0
  await handlers.index(job, { db, engine: null, progress: () => {}, shouldStop: () => ++batches > 1 })
  const partial = count(db, 'SELECT count(*) FROM messages_fts')
  assert.ok(partial > 0 && partial < 2500)
  assert.equal(statuses(db).index, 'running')

  // restart
  assert.equal(recover(db), 1)
  await new JobRunner(db, handlers, () => null).drain()
  assert.equal(count(db, 'SELECT count(*) FROM messages_fts'), 2500)
  assert.equal(statuses(db).index, 'done')
})

test('engine jobs wait for a key, then run; a failure mid-way retries without redoing finished batches', async () => {
  const { db } = setup()
  await new JobRunner(db, handlers, () => null).drain()
  assert.deepEqual(statuses(db), { index: 'done', media: 'blocked', embed: 'blocked', summarize: 'blocked', extract: 'blocked', profile: 'blocked' })

  const engine = createFakeEngine({ failEmbedOnCall: 2 })
  unblock(db)
  const runner = new JobRunner(db, handlers, () => engine)
  await runner.drain()
  const embedJob = listJobs(db).find((j) => j.kind === 'embed')!
  assert.equal(embedJob.status, 'failed')
  assert.match(embedJob.error ?? '', /fake network failure/)
  const firstBatch = count(db, 'SELECT count(*) FROM embeddings')
  assert.ok(firstBatch > 0)

  const callsBefore = engine.calls.embed
  retry(db, embedJob.id)
  await runner.drain()
  const chunks = count(db, 'SELECT count(*) FROM chunks')
  assert.equal(count(db, 'SELECT count(*) FROM embeddings'), chunks)
  // only the batches still missing were sent again
  assert.equal(engine.calls.embed - callsBefore, Math.ceil((chunks - firstBatch) / 32))
  assert.deepEqual(statuses(db), { index: 'done', media: 'done', embed: 'done', summarize: 'done', extract: 'done', profile: 'done' })
  assert.ok(count(db, 'SELECT count(*) FROM summaries') > 0)

  // running everything again changes nothing and calls nothing
  const before = { ...engine.calls }
  for (const j of listJobs(db)) retry(db, j.id)
  db.prepare("UPDATE jobs SET status = 'queued'").run()
  await runner.drain()
  assert.deepEqual(engine.calls, before)
})

test('on start, jobs of old versions go and missing current ones are queued, without redoing finished work', () => {
  const { db, chatId } = setup()
  db.prepare("UPDATE jobs SET status = 'done'").run()
  // what an older app left: an extract job of a version no longer built, and no profile job
  db.prepare("UPDATE jobs SET dedupe_key = 'extract:chat:' || chat_id || ':v0' WHERE kind = 'extract'").run()
  db.prepare("DELETE FROM jobs WHERE kind = 'profile'").run()
  syncJobs(db)
  assert.deepEqual(statuses(db), { index: 'done', media: 'done', embed: 'done', summarize: 'done', extract: 'queued', profile: 'queued' })
  assert.equal(listJobs(db).length, 6)
  syncJobs(db)
  assert.equal(listJobs(db).filter((j) => j.chat_id === chatId).length, 5)
})
