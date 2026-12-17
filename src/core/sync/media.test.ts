import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDb } from '../db/open.ts'
import { setMediaRoot } from '../media/store.ts'
import { ensureSyncSchema } from './schema.ts'
import { createContactBook } from './contacts.ts'
import { createParticipantResolver } from './participants.ts'
import { createIngester } from './ingest.ts'
import { toSyncMessage } from './message.ts'
import { unpack } from './mediaPayload.ts'
import { downloadPendingMedia } from './mediaDownload.ts'

const dir = mkdtempSync(join(tmpdir(), 'recall-sync-media-'))
setMediaRoot(dir)
process.on('exit', () => rmSync(dir, { recursive: true, force: true }))

const CHAT = '5511900000001@s.whatsapp.net'
const at = Date.UTC(2026, 2, 10, 12, 1, 5) / 1000
const voiceNote = (id: string, extra: Record<string, unknown> = {}) => ({
  key: { remoteJid: CHAT, fromMe: false, id },
  messageTimestamp: at,
  message: { audioMessage: { url: 'https://mmg.example/x', mimetype: 'audio/ogg; codecs=opus', fileLength: 2048, mediaKey: Buffer.from([1, 2, 3, 250]), ptt: true, ...extra } },
})

function setup() {
  const db = openDb(':memory:')
  ensureSyncSchema(db)
  const contacts = createContactBook(db)
  const ingest = createIngester(db, { participantFor: createParticipantResolver(db, contacts, () => 'Eu'), offset: () => -180 })
  const chatId = Number(db.prepare("INSERT INTO chats (name, kind) VALUES ('Bia', 'direct')").run().lastInsertRowid)
  const run = Number(db.prepare("INSERT INTO sync_runs (trigger, started_at) VALUES ('manual', '2026-03-10T00:00:00Z')").run().lastInsertRowid)
  return { db, contacts, ingest, chatId, run }
}

test('a synced voice note waits for its file; the download keeps the decryption key intact and queues nothing twice', async () => {
  const { db, contacts, ingest, chatId, run } = setup()
  const m = toSyncMessage(voiceNote('A1'), contacts)!
  assert.equal(m.media?.ext, 'opus')
  ingest(chatId, [m], run)
  ingest(chatId, [m], run)
  assert.equal(db.prepare('SELECT count(*) FROM sync_media').pluck().get(), 1)

  const seen: Buffer[] = []
  const chats = await downloadPendingMedia(db, async (payload) => {
    const msg = unpack<{ message: { audioMessage: { mediaKey: Buffer } } }>(payload)
    seen.push(msg.message.audioMessage.mediaKey)
    return new Uint8Array([9, 9, 9])
  })
  assert.deepEqual(chats, [chatId])
  assert.deepEqual([...seen[0]], [1, 2, 3, 250])
  assert.equal(db.prepare("SELECT ext FROM media_files WHERE source = 'whatsapp'").pluck().get(), 'opus')
  assert.equal(db.prepare('SELECT count(*) FROM sync_media').pluck().get(), 0)
})

test('an expired file is tried three times and given up; one announced over the size limit is never fetched', async () => {
  const { db, contacts, ingest, chatId, run } = setup()
  ingest(chatId, [toSyncMessage(voiceNote('B1'), contacts)!, toSyncMessage(voiceNote('B2', { fileLength: 500 * 1024 * 1024 }), contacts)!], run)
  let calls = 0
  for (let i = 0; i < 4; i++)
    await downloadPendingMedia(db, async () => {
      calls++
      throw new Error('410 gone')
    })
  assert.equal(calls, 3)
  assert.equal(db.prepare("SELECT skipped FROM media_files WHERE skipped IS NOT NULL").pluck().get(), 'grande')
})
