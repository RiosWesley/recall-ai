import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { ensureEmbeddings, handlers } from '../indexing/handlers.ts'
import { memorySearch } from '../search/memory.ts'
import { listJobs } from '../jobs/queue.ts'
import type { AiEngine } from './engine.ts'
import { mixedEngine } from './mixed.ts'
import { localSchema } from './local/engine.ts'
import { costUsd } from './prices.ts'
import { readEngineMode, saveEngineMode } from './mode.ts'

/** An engine that answers with its own name and embeds every text as `vec`. */
function fake(name: string, vec: number[] = [1, 0]): AiEngine & { calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    models: { answer: `${name}-a`, extract: `${name}-x`, enrich: `${name}-r`, embed: `${name}-e`, embedDims: vec.length },
    async embed(texts) {
      calls.push('embed')
      return texts.map(() => Float32Array.from(vec))
    },
    async generateStructured({ purpose }) {
      calls.push(purpose)
      return { from: name }
    },
    async *answerStream() {
      calls.push('resposta')
      yield name
    },
  }
}

test('the mixed engine sends each kind of work where the routing says, and names the models that did it', async () => {
  const cloud = fake('nuvem')
  const local = fake('local')
  const e = mixedEngine({ nuvem: cloud, local }, { resumo: 'local', extracao: 'nuvem', perfil: 'local', resposta: 'nuvem', embed: 'local' })
  assert.deepEqual(await e.generateStructured({ system: '', prompt: '', schema: {}, purpose: 'resumo' }), { from: 'local' })
  assert.deepEqual(await e.generateStructured({ system: '', prompt: '', schema: {}, purpose: 'extracao' }), { from: 'nuvem' })
  assert.deepEqual(await e.generateStructured({ system: '', prompt: '', schema: {}, purpose: 'perfil' }), { from: 'local' })
  let text = ''
  for await (const t of e.answerStream({ system: '', prompt: '' })) text += t
  assert.equal(text, 'nuvem')
  await e.embed(['a'], 'query', 'busca')
  assert.deepEqual(cloud.calls, ['extracao', 'resposta'])
  assert.deepEqual(local.calls, ['resumo', 'perfil', 'embed'])
  assert.deepEqual(e.models, { answer: 'nuvem-a', extract: 'nuvem-x', enrich: 'local-r', embed: 'local-e', embedDims: 2 })
})

test('the local schema pins dates to AAAA-MM-DD and caps lists, without touching the original', () => {
  const schema = {
    type: 'object',
    properties: {
      events: {
        type: 'array',
        items: { type: 'object', properties: { date: { type: 'string', description: 'AAAA-MM-DD, o dia' }, title: { type: 'string' }, ids: { type: 'array', items: { type: 'integer' } } } },
      },
    },
  }
  const s = localSchema(schema) as any
  assert.equal(s.properties.events.maxItems, 25)
  assert.match('2024-03-15', new RegExp(s.properties.events.items.properties.date.pattern))
  assert.doesNotMatch('0217-03-15', new RegExp(s.properties.events.items.properties.date.pattern))
  assert.doesNotMatch('2024-15-03', new RegExp(s.properties.events.items.properties.date.pattern))
  assert.equal(s.properties.events.items.properties.title.pattern, undefined)
  assert.equal(s.properties.events.items.properties.ids.maxItems, 8)
  assert.equal((schema.properties.events as any).maxItems, undefined)
})

test('local calls cost nothing and Flex calls cost half', () => {
  assert.equal(costUsd('local/qwen3.5-4b', '2026-12-17T10:00:00.000Z', 5000, 900), 0)
  assert.equal(costUsd('gemini-3.8-flash', '2026-12-17T10:00:00.000Z', 1_000_000, 100_000, 'flex'), (0.75 + 0.375) / 2)
})

test('the engine mode is a setting; anything unknown reads as the cloud', () => {
  const db = openDb(':memory:')
  assert.equal(readEngineMode(db), 'nuvem')
  saveEngineMode(db, 'local')
  assert.equal(readEngineMode(db), 'local')
  db.prepare("UPDATE settings SET value = 'outro' WHERE key = 'engine.mode'").run()
  assert.equal(readEngineMode(db), 'nuvem')
})

test('vectors of another embedding model are never compared; changing model queues them to be made again', async () => {
  const db = openDb(':memory:')
  const { chatId } = commitImport(
    db,
    fromSource({ fileName: 'Ana.txt', chatName: 'Ana', text: '02/03/2024 09:00 - Bia: comecei no estágio\n02/03/2024 09:01 - Ana: que bom', mediaCount: 0 }),
    { selfName: 'Bia' },
  )
  const said = db.prepare('SELECT min(id) FROM messages').pluck().get() as number
  db.prepare(
    "INSERT INTO facts (chat_id, participant_id, subject, period, version, model, text, category, importance, at, source_message_ids) VALUES (?, NULL, 'Bia', '2024-03', ?, 'm', 'Começou um estágio.', 'trabalho', 3, '2024-03-02', ?)",
  ).run(chatId, INDEX_VERSION.extract, JSON.stringify([said]))
  const noop = { db, progress() {}, shouldStop: () => false }
  const job = { chat_id: chatId } as Parameters<(typeof handlers)['embed']>[0]

  // the cloud model embeds chunks and the fact
  const cloud = fake('nuvem', [1, 0])
  await handlers.index(job, { ...noop, engine: null })
  await handlers.embed(job, { ...noop, engine: cloud })
  assert.equal(ensureEmbeddings(db, cloud), 0)

  // a local model with the same size of vector: the cloud vectors exist but are not its own
  const local = fake('local', [0, 1])
  const notes = await memorySearch(db, local, 'trabalho novo', [], {})
  assert.equal(notes.length, 0, 'no word in common and no vector of this model: nothing to rank')
  assert.equal(ensureEmbeddings(db, local), 1)
  assert.equal(listJobs(db).filter((j) => j.kind === 'embed' && j.status === 'queued').length, 1)

  await handlers.embed(job, { ...noop, engine: local })
  assert.equal(ensureEmbeddings(db, local), 0)
  assert.equal((await memorySearch(db, local, 'trabalho novo', [], {})).length, 1)
})
