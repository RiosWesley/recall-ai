import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, parse } from 'node:path'
import { openDb, type Db } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { readOnboarding, shouldShowOnboarding } from '../onboarding/state.ts'
import { completeWipe, pendingWipe, requestWipe } from './wipe.ts'
import { assertDataFolder, dataSizes } from './folder.ts'
import { wipeDerived } from './derived.ts'

const EXPORT = ['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Pedro: tudo bem?', '02/03/2024 09:00 - Marina: bom dia'].join('\n')

function seed(db: Db) {
  commitImport(db, fromSource({ fileName: 'Conversa do WhatsApp com Pedro.txt', text: EXPORT, chatName: 'Pedro', mediaCount: 0 }), { selfName: 'Marina' })
  const put = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
  put.run('gemini.key.encrypted', 'c2VncmVkbw==')
  put.run('openrouter.key.encrypted', 'b3V0cm8=')
  put.run('engine.mode', 'economico')
  put.run('aparencia', JSON.stringify({ tema: 'escuro', movimento: 'reduzir', fotos: true }))
  put.run('sync.paired', '1')
  put.run('onboarding', JSON.stringify({ status: 'feito', step: 'comecar', mode: 'economico' }))
}

/** A data folder like the app's, inside a parent that also holds a file the wipe must never touch. */
function scratch() {
  const parent = mkdtempSync(join(tmpdir(), 'recall-wipe-'))
  const dir = join(parent, 'recall')
  mkdirSync(join(dir, 'midia', 'ab'), { recursive: true })
  mkdirSync(join(dir, 'whatsapp', 'fotos'), { recursive: true })
  writeFileSync(join(dir, 'midia', 'ab', 'abcd.jpg'), Buffer.alloc(2000))
  writeFileSync(join(dir, 'whatsapp', 'session.db'), Buffer.alloc(300))
  writeFileSync(join(dir, 'whatsapp', 'fotos', 'p1.jpg'), Buffer.alloc(700))
  writeFileSync(join(dir, 'janela.json'), '{"width":1200}')
  writeFileSync(join(parent, 'vizinho.txt'), 'fora da pasta de dados')
  const db = openDb(join(dir, 'recall.db'))
  seed(db)
  db.close()
  return { parent, dir }
}

const settingsOf = (db: Db) => Object.fromEntries((db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]).map((r) => [r.key, r.value]))

test('a wipe that keeps the optional parts leaves an empty database with keys and appearance, and a pending first run', () => {
  const { parent, dir } = scratch()
  try {
    assert.deepEqual(dataSizes(dir).media, 2000)
    assert.equal(dataSizes(dir).photos, 700)
    assert.equal(dataSizes(dir).whatsapp, 300)

    requestWipe(dir, { keepKeys: true, keepAppearance: true, keepModels: true })
    assert.ok(pendingWipe(dir))
    let modelsRemoved = false
    const done = completeWipe(dir, { removeModels: () => (modelsRemoved = true) })
    assert.deepEqual(done, { keepKeys: true, keepAppearance: true, keepModels: true })
    assert.equal(modelsRemoved, false)

    assert.equal(existsSync(join(dir, 'midia')), false)
    assert.equal(existsSync(join(dir, 'whatsapp')), false)
    assert.equal(pendingWipe(dir), null)
    // outside the wiped parts: untouched
    assert.equal(readFileSync(join(parent, 'vizinho.txt'), 'utf8'), 'fora da pasta de dados')
    assert.equal(existsSync(join(dir, 'janela.json')), true)

    const db = openDb(join(dir, 'recall.db'))
    for (const t of ['chats', 'messages', 'participants', 'people', 'import_runs', 'jobs']) assert.equal(db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get(), 0, t)
    const s = settingsOf(db)
    assert.equal(s['gemini.key.encrypted'], 'c2VncmVkbw==')
    assert.equal(s['openrouter.key.encrypted'], 'b3V0cm8=')
    assert.equal(s['engine.mode'], 'economico')
    assert.ok(s.aparencia)
    assert.equal(s['sync.paired'], undefined)
    // the first run shows again even though the engine is configured
    assert.equal(readOnboarding(db)?.status, 'pendente')
    assert.equal(shouldShowOnboarding(readOnboarding(db), { chats: false, engineConfigured: true }), true)
    db.close()
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('a wipe that removes everything drops keys, mode and appearance and asks for the models to go', () => {
  const { parent, dir } = scratch()
  try {
    requestWipe(dir, { keepKeys: false, keepAppearance: false, keepModels: false })
    let modelsRemoved = false
    completeWipe(dir, { removeModels: () => (modelsRemoved = true) })
    assert.equal(modelsRemoved, true)
    const db = openDb(join(dir, 'recall.db'))
    assert.deepEqual(Object.keys(settingsOf(db)), ['onboarding'])
    db.close()
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('a wipe interrupted after the old database went is finished from the new one, keys included', () => {
  const { parent, dir } = scratch()
  try {
    // the state a restart can find: the new database built, the old one already deleted, media still there
    requestWipe(dir, { keepKeys: true, keepAppearance: false, keepModels: true })
    const next = openDb(join(dir, 'recall-novo.db'))
    next.prepare("INSERT INTO settings (key, value) VALUES ('gemini.key.encrypted', 'c2VncmVkbw==')").run()
    next.pragma('journal_mode = DELETE')
    next.close()
    for (const f of ['recall.db', 'recall.db-wal', 'recall.db-shm']) rmSync(join(dir, f), { force: true })

    completeWipe(dir)
    assert.equal(existsSync(join(dir, 'midia')), false)
    assert.equal(existsSync(join(dir, 'recall-novo.db')), false)
    const db = openDb(join(dir, 'recall.db'))
    assert.equal(settingsOf(db)['gemini.key.encrypted'], 'c2VncmVkbw==')
    db.close()
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('nothing happens without a request, and a folder that is not the app own is refused', () => {
  const { parent, dir } = scratch()
  try {
    assert.equal(completeWipe(dir), null)
    assert.equal(existsSync(join(dir, 'midia', 'ab', 'abcd.jpg')), true)
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
  assert.throws(() => assertDataFolder(parse(tmpdir()).root))
  assert.throws(() => assertDataFolder(homedir()))
  assert.throws(() => assertDataFolder(join(homedir(), '..')))
  assert.throws(() => assertDataFolder('recall'))
  assert.throws(() => requestWipe(homedir(), { keepKeys: true, keepAppearance: true, keepModels: true }))
  assert.equal(assertDataFolder(join(homedir(), 'AppData', 'Roaming', 'recall')), join(homedir(), 'AppData', 'Roaming', 'recall'))
})

test('wiping what the AI generated keeps messages and people and queues the work again', () => {
  const db = openDb(':memory:')
  seed(db)
  const chatId = db.prepare('SELECT id FROM chats').pluck().get() as number
  const msg = db.prepare('SELECT id FROM messages LIMIT 1').pluck().get() as number
  db.prepare("INSERT INTO facts (chat_id, period, version, model, text, source_message_ids) VALUES (?, '2024-03', 3, 'm', 'Pedro mora em Recife.', ?)").run(chatId, `[${msg}]`)
  db.prepare("INSERT INTO summaries (chat_id, period, version, model, input_sha1, text, source_message_ids) VALUES (?, '2024-03', 2, 'm', 'x', 'Resumo.', '[]')").run(chatId)
  db.prepare("INSERT INTO profiles (entity, version, model, input_sha1, text, fact_ids) VALUES ('p1', 2, 'm', 'x', 'Bio.', '[]')").run()
  db.prepare("INSERT INTO asked (question, asked_at, answer) VALUES ('onde o Pedro mora?', '2026-12-01', '{}')").run()
  db.prepare("UPDATE jobs SET status = 'done'").run()

  const removed = wipeDerived(db)
  assert.deepEqual([removed.facts, removed.summaries, removed.profiles], [1, 1, 1])
  for (const t of ['facts', 'summaries', 'profiles', 'events', 'embeddings', 'media_texts']) assert.equal(db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get(), 0, t)
  assert.equal(db.prepare('SELECT COUNT(*) FROM messages').pluck().get(), 3)
  assert.equal(db.prepare('SELECT COUNT(*) FROM asked').pluck().get(), 1)
  assert.ok((db.prepare('SELECT COUNT(*) FROM people').pluck().get() as number) > 0)
  const queued = db.prepare("SELECT kind FROM jobs WHERE status = 'queued' ORDER BY kind").pluck().all()
  assert.deepEqual(queued, ['embed', 'extract', 'index', 'media', 'profile', 'summarize'])
  assert.equal(settingsOf(db)['gemini.key.encrypted'], 'c2VncmVkbw==')
})
