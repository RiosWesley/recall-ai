import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../core/db/open.ts'
import { claimNext, enqueue, statusOf } from '../core/jobs/queue.ts'
import type { LocalHost } from '../core/ai/local/host.ts'
import { createEngineHolder } from './engineHolder.ts'
import { missingFor } from './engineRoutes.ts'

const all = { runtime: true, models: new Set(['gemma-4-e4b', 'embeddinggemma-300m']) }

test('each mode says the first thing it still needs: local never asks for a key, misto needs key and local search', () => {
  assert.equal(missingFor('local', { ...all, hasKey: false }), null)
  assert.equal(missingFor('local', { hasKey: true, runtime: false, models: all.models }), 'motor-local')
  // the thinking variant is the same file as the plain one
  assert.equal(missingFor('local', { hasKey: false, runtime: true, models: new Set(['gemma-4-e4b-thinking', 'embeddinggemma-300m']) }), null)
  assert.equal(missingFor('local', { hasKey: false, runtime: true, models: new Set(['embeddinggemma-300m']) }), 'modelo')
  assert.equal(missingFor('misto', { ...all, hasKey: false }), 'chave')
  assert.equal(missingFor('misto', { hasKey: true, runtime: true, models: new Set(['embeddinggemma-300m']) }), null)
  assert.equal(missingFor('nuvem', { hasKey: true, runtime: false, models: new Set() }), null)
})

test('switching mode requeues running work, stops the local servers and builds the new engine', async () => {
  const db = openDb(':memory:')
  let stopped = 0
  let changes = 0
  const holder = createEngineHolder({
    db,
    keys: { get: () => null, source: () => null, canStore: () => true },
    installed: () => all,
    makeHost: () => ({ stop: async () => void stopped++, loaded: null }) as unknown as LocalHost,
    onChange: () => void changes++,
  })
  // no key: the cloud mode cannot run, and says why
  assert.equal(holder.get(), null)
  assert.equal(holder.status().missing, 'chave')

  enqueue(db, 'embed', null, 1)
  const job = claimNext(db, true)!
  await holder.setMode('local')
  assert.equal(statusOf(db, job.id), 'queued')
  assert.equal(changes, 1)
  const local = holder.get()!
  assert.equal(local.models.embed, 'local/embeddinggemma-300m')
  assert.equal(holder.status().configured, true)

  await holder.setMode('nuvem')
  assert.equal(stopped, 1, 'the local servers are let go when leaving local mode')
  assert.equal(holder.get(), null)
})
