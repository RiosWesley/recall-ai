import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../core/db/open.ts'
import { claimNext, enqueue, statusOf } from '../core/jobs/queue.ts'
import type { LocalHost } from '../core/ai/local/host.ts'
import { saveEngineMode } from '../core/ai/mode.ts'
import { createEngineHolder } from './engineHolder.ts'
import { missingFor, routesFor, waitingText } from './engineRoutes.ts'

const all = { runtime: true, models: new Set(['gemma-4-e4b', 'embeddinggemma-300m']) }
const keys = (gemini: boolean, openrouter = false) => ({ gemini, openrouter })

test('each mode says the first thing it still needs: local never asks for a key, misto needs key and local search', () => {
  assert.equal(missingFor('local', { ...all, keys: keys(false) }), null)
  assert.equal(missingFor('local', { keys: keys(true), runtime: false, models: all.models }), 'motor-local')
  // the thinking variant is the same file as the plain one
  assert.equal(missingFor('local', { keys: keys(false), runtime: true, models: new Set(['gemma-4-e4b-thinking', 'embeddinggemma-300m']) }), null)
  assert.equal(missingFor('local', { keys: keys(false), runtime: true, models: new Set(['embeddinggemma-300m']) }), 'modelo')
  assert.equal(missingFor('misto', { ...all, keys: keys(false) }), 'chave')
  assert.equal(missingFor('misto', { keys: keys(true), runtime: true, models: new Set(['embeddinggemma-300m']) }), null)
  assert.equal(missingFor('nuvem', { keys: keys(true), runtime: false, models: new Set() }), null)
})

test('the economical mode needs the OpenRouter key and the local search model, not the Gemini key nor the media reader', () => {
  const search = new Set(['embeddinggemma-300m'])
  assert.equal(missingFor('economico', { keys: keys(true, false), runtime: true, models: search }), 'chave')
  assert.equal(missingFor('economico', { keys: keys(false, true), runtime: false, models: search }), 'motor-local')
  assert.equal(missingFor('economico', { keys: keys(false, true), runtime: true, models: new Set() }), 'modelo')
  assert.equal(missingFor('economico', { keys: keys(false, true), runtime: true, models: search }), null)
  assert.equal(waitingText('chave', 'economico'), 'Esperando a chave do OpenRouter (Ajustes > Motor de IA).')
  assert.equal(waitingText('chave', 'misto'), 'Esperando a chave do Gemini (Ajustes > Motor de IA).')

  // text on OpenRouter, search here; media here with the reader, else Gemini Flex with its key, else here (and waits)
  const where = (have: Parameters<typeof routesFor>[1]) => Object.fromEntries(routesFor('economico', have).map((r) => [r.work, `${r.where}${r.flex ? ' flex' : ''}`]))
  const base = { runtime: true, models: search }
  assert.deepEqual(where({ ...base, keys: keys(false, true) }), { resposta: 'openrouter', extracao: 'openrouter', resumo: 'openrouter', perfil: 'openrouter', busca: 'local', midia: 'local' })
  assert.equal(where({ ...base, keys: keys(true, true) }).midia, 'nuvem flex')
  assert.equal(where({ runtime: true, models: new Set([...search, 'gemma-4-e4b-media']), keys: keys(true, true) }).midia, 'local')
})

const noKey = { get: () => null, source: () => null, canStore: () => true }

test('switching mode requeues running work, stops the local servers and builds the new engine', async () => {
  const db = openDb(':memory:')
  saveEngineMode(db, 'nuvem')
  let stopped = 0
  let changes = 0
  const holder = createEngineHolder({
    db,
    keys: { gemini: noKey, openrouter: noKey },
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
