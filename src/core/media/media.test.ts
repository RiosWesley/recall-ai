import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { openDb, type Db } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { EngineError, MissingToolError, type AiEngine, type MediaRequest } from '../ai/engine.ts'
import { handlers, reprocess, writeChunks } from '../indexing/handlers.ts'
import { chatMessages } from '../indexing/messages.ts'
import { windows, windowText } from '../indexing/windows.ts'
import { ftsSearch } from '../search/fts.ts'
import { attachmentName, captionOf } from './attachments.ts'
import { mapAttachments, storeExportMedia } from './fromExport.ts'
import { readMedia } from './understand.ts'
import { setMediaRoot } from './store.ts'
import type { Job } from '../jobs/queue.ts'

const dir = mkdtempSync(join(tmpdir(), 'recall-media-test-'))
setMediaRoot(join(dir, 'midia'))
process.on('exit', () => rmSync(dir, { recursive: true, force: true }))

/** A zip with stored (uncompressed) entries: enough for the importer's reader. */
function zip(path: string, files: Record<string, Buffer>) {
  const local: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const [name, data] of Object.entries(files)) {
    const n = Buffer.from(name)
    const h = Buffer.alloc(30)
    h.writeUInt32LE(0x04034b50, 0)
    h.writeUInt32LE(crc32(data), 14)
    h.writeUInt32LE(data.length, 18)
    h.writeUInt32LE(data.length, 22)
    h.writeUInt16LE(n.length, 26)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0)
    c.writeUInt32LE(crc32(data), 16)
    c.writeUInt32LE(data.length, 20)
    c.writeUInt32LE(data.length, 24)
    c.writeUInt16LE(n.length, 28)
    c.writeUInt32LE(offset, 42)
    local.push(h, n, data)
    central.push(c, n)
    offset += 30 + n.length + data.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 8)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  writeFileSync(path, Buffer.concat([...local, cd, end]))
}

const src = (text: string) => fromSource({ fileName: 'Conversa do WhatsApp com Bia.zip', text, chatName: 'Bia', mediaCount: 0 })

const withoutMedia = ['10/03/2026 09:00 - Bia: bom dia', '10/03/2026 09:01 - Bia: <Mídia oculta>', '10/03/2026 09:01 - Bia: <Mídia oculta>', '10/03/2026 09:05 - Caio: ok'].join('\n')
const withMedia = [
  '10/03/2026 09:00 - Bia: bom dia',
  '10/03/2026 09:01 - Bia: PTT-20260310-WA0001.opus (arquivo anexado)',
  '10/03/2026 09:01 - Bia: IMG-20260310-WA0002.jpg (arquivo anexado)',
  'olha o cartaz',
  '10/03/2026 09:05 - Caio: ok',
].join('\n')

test('the export names its files in two ways, and the caption is what follows the marker', () => {
  assert.equal(attachmentName('IMG-20260310-WA0002.jpg (arquivo anexado)\nolha o cartaz'), 'IMG-20260310-WA0002.jpg')
  assert.equal(attachmentName('‎<anexado: 00000012-PHOTO-2026-03-10-09-01-05.jpg>'), '00000012-PHOTO-2026-03-10-09-01-05.jpg')
  assert.equal(attachmentName('<Mídia oculta>'), null)
  assert.equal(captionOf('IMG-20260310-WA0002.jpg (arquivo anexado)\nolha o cartaz'), 'olha o cartaz')
  assert.equal(captionOf('<Mídia oculta>'), '')
  const msgs: { kind: 'media' | 'text'; body: string }[] = [
    { kind: 'media', body: 'IMG-20260310-WA0002.jpg (arquivo anexado)' },
    { kind: 'text', body: 'IMG-20260310-WA0002.jpg' },
    { kind: 'media', body: '<attached: 00000013-AUDIO-2026-03-10-09-02-00.opus>' },
    { kind: 'media', body: 'VID-20260310-WA0003.mp4 (file attached)' },
  ]
  // folders inside the zip and letter case do not matter; a file the zip lacks maps to nothing
  const map = mapAttachments(msgs, [{ name: 'chat/img-20260310-wa0002.JPG' }, { name: '00000013-AUDIO-2026-03-10-09-02-00.opus' }, { name: '_chat.txt' }])
  assert.deepEqual([...map], [
    [0, 'chat/img-20260310-wa0002.JPG'],
    [2, '00000013-AUDIO-2026-03-10-09-02-00.opus'],
  ])
})

function chatWithMedia(db: Db) {
  const first = commitImport(db, src(withoutMedia), { selfName: null })
  const path = join(dir, `export-${Math.random().toString(36).slice(2)}.zip`)
  zip(path, { 'Conversa do WhatsApp com Bia.txt': Buffer.from(withMedia), 'PTT-20260310-WA0001.opus': Buffer.from('audio bytes'), 'IMG-20260310-WA0002.jpg': Buffer.from('image bytes') })
  const ex = src(withMedia)
  const second = commitImport(db, ex, { chatId: first.chatId, selfName: null })
  return { first, second, report: storeExportMedia(db, path, ex.parsed.messages, second.messageIds) }
}

test('an export with media after one without adds no messages: the files land on the media messages already there', () => {
  const db = openDb(':memory:')
  const { first, second, report } = chatWithMedia(db)
  assert.equal(first.added, 4)
  assert.deepEqual([second.added, second.alreadyPresent], [0, 4])
  assert.deepEqual(report, { stored: 2, tooLarge: 0, missing: 0 })
  const linked = db.prepare('SELECT m.body, f.ext FROM media_files f JOIN messages m ON m.id = f.message_id ORDER BY m.ord').all() as { body: string; ext: string }[]
  assert.deepEqual(linked.map((r) => r.ext), ['opus', 'jpg'])
})

test('a media message the connection stored (caption as body) is recognised by minute and sender, not added again', () => {
  const db = openDb(':memory:')
  const r = commitImport(db, src('10/03/2026 09:00 - Bia: bom dia'), { selfName: null })
  const bia = db.prepare("SELECT id FROM participants WHERE display_name = 'Bia'").pluck().get() as number
  // what the connection writes for a photo with a caption
  db.prepare("INSERT INTO messages (chat_id, identity, at, sec, ord, participant_id, kind, media_type, body, import_run_id) VALUES (?, 'sync-1', '2026-03-10T09:01', 5, 0, ?, 'media', 'image', 'olha o cartaz', ?)").run(r.chatId, bia, r.importRunId)
  const again = commitImport(db, src(['10/03/2026 09:00 - Bia: bom dia', '10/03/2026 09:01 - Bia: IMG-20260310-WA0002.jpg (arquivo anexado)', 'olha o cartaz'].join('\n')), { chatId: r.chatId, selfName: null })
  assert.deepEqual([again.added, again.alreadyPresent], [0, 2])
  // a second photo in the same minute is new: only one stored message was there to pair with
  const more = commitImport(db, src(['10/03/2026 09:01 - Bia: IMG-20260310-WA0002.jpg (arquivo anexado)', '10/03/2026 09:01 - Bia: IMG-20260310-WA0003.jpg (arquivo anexado)'].join('\n')), { chatId: r.chatId, selfName: null })
  assert.equal(more.added, 1)
})

/** Reads by file content; fails for one file, as a corrupt file would. */
function fakeReader(fail: (req: MediaRequest) => Error | null = () => null) {
  const calls: MediaRequest[] = []
  const engine = {
    models: { answer: 'a', extract: 'x', enrich: 'r', embed: 'e', embedDims: 2 },
    parallel: () => 2,
    async readMedia(req: MediaRequest) {
      calls.push(req)
      const err = fail(req)
      if (err) throw err
      return { text: req.kind === 'audio' ? 'a consulta no dentista ficou para quinta às 15h' : 'cartaz da festa junina da escola', model: 'fake-media' }
    },
  } as unknown as AiEngine
  return { engine, calls }
}

const ctx = (db: Db, engine: AiEngine | null) => ({ db, engine, progress: () => {}, shouldStop: () => false })

test('a transcription joins the word index, the chunks and the windows, labelled as such, cited by the original message', async () => {
  const db = openDb(':memory:')
  const { first } = chatWithMedia(db)
  const { engine, calls } = fakeReader()
  assert.equal((await readMedia(first.chatId, ctx(db, engine))).wrote, true)
  assert.equal(calls.length, 2)
  // the media rows are unchanged; the reading sits beside them
  assert.equal(db.prepare("SELECT count(*) FROM messages WHERE body = '<Mídia oculta>'").pluck().get(), 2)

  await handlers.index({ chat_id: first.chatId } as Job, ctx(db, null))
  const audioId = db.prepare("SELECT message_id FROM media_texts WHERE kind = 'transcricao'").pluck().get() as number
  assert.deepEqual(ftsSearch(db, ['dentista'], {}), [audioId])

  writeChunks(db, first.chatId)
  const chunk = db.prepare('SELECT text, message_ids FROM chunks').get() as { text: string; message_ids: string }
  assert.match(chunk.text, /\[Áudio, transcrição automática\] a consulta no dentista/)
  assert.ok((JSON.parse(chunk.message_ids) as number[]).includes(audioId))

  const rows = chatMessages(db, first.chatId, "AND (m.kind = 'text' OR m.kind = 'media')").filter((m) => m.kind === 'text' || m.derived)
  const text = windowText(windows(rows)[0].rows)
  assert.match(text, /não foram digitadas/)
  assert.match(text, new RegExp(`\\[m${audioId}\\] 09:01 Bia: \\[Áudio, transcrição automática\\]`))

  // running again reads nothing: everything is read at this version
  assert.equal((await readMedia(first.chatId, ctx(db, engine))).wrote, false)
  assert.equal(calls.length, 2)
})

test('a file that cannot be read is given up after three tries; an engine-wide failure fails the job instead', async () => {
  const db = openDb(':memory:')
  const { first } = chatWithMedia(db)
  const broken = fakeReader((req) => (req.kind === 'image' ? new EngineError('arquivo corrompido', 'bad-output') : null))
  for (let i = 0; i < 4; i++) await readMedia(first.chatId, ctx(db, broken.engine))
  assert.equal(broken.calls.filter((c) => c.kind === 'image').length, 3)
  assert.equal(db.prepare('SELECT attempts FROM media_texts WHERE text IS NULL').pluck().get(), 3)
  // "Reprocessar" gives the file its tries back
  reprocess(db, first.chatId)
  await readMedia(first.chatId, ctx(db, broken.engine))
  assert.equal(broken.calls.filter((c) => c.kind === 'image').length, 4)

  const db2 = openDb(':memory:')
  const other = chatWithMedia(db2)
  const offline = fakeReader(() => new EngineError('sem conexão', 'network'))
  await assert.rejects(readMedia(other.first.chatId, ctx(db2, offline.engine)), /sem conexão/)
  assert.equal(db2.prepare('SELECT count(*) FROM media_texts').pluck().get(), 0)
})

test('a voice note waiting for a missing tool does not hold up the photo after it, and is not counted as a failed try', async () => {
  const db = openDb(':memory:')
  const { first } = chatWithMedia(db)
  const noTool = fakeReader((req) => (req.kind === 'audio' ? new MissingToolError('Esperando o ffmpeg') : null))
  const pass = await readMedia(first.chatId, ctx(db, noTool.engine))
  assert.equal(pass.wrote, true)
  assert.match(pass.waiting?.message ?? '', /ffmpeg/)
  assert.deepEqual(db.prepare('SELECT kind FROM media_texts').pluck().all(), ['descricao'])
  // the tool arrives: the voice note is read on the next pass
  const ready = fakeReader()
  const again = await readMedia(first.chatId, ctx(db, ready.engine))
  assert.deepEqual([again.wrote, again.waiting, ready.calls.map((c) => c.kind)], [true, null, ['audio']])
})
