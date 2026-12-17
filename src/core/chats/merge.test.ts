import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { ensureSyncSchema } from '../sync/schema.ts'
import { mergeChats, planMerge } from './merge.ts'

const exported = (chatName: string, lines: string[]) => fromSource({ fileName: `Conversa do WhatsApp com ${chatName}.txt`, chatName, text: lines.join('\n'), mediaCount: 0 })
const bodies = (db: ReturnType<typeof openDb>, chatId: number) =>
  db.prepare('SELECT p.display_name || \': \' || m.body FROM messages m JOIN participants p ON p.id = m.participant_id WHERE m.chat_id = ? ORDER BY m.at, m.ord, m.id').pluck().all(chatId)

test('merging a chat by hand keeps each message once, carries what pointed at the dropped twin, and a later export repeats nothing', () => {
  const db = openDb(':memory:')
  ensureSyncSchema(db)
  const older = [
    '01/03/2024 10:00 - Marina: oi',
    '01/03/2024 10:01 - Pedro Duarte: tudo bem? <Esta mensagem foi editada>',
    '01/03/2024 10:02 - Pedro Duarte: <Mídia oculta>',
  ]
  const a = commitImport(db, exported('Pedro Duarte', older), { selfName: 'Marina' })
  // the same conversation, kept under another name and holding one message more
  const b = commitImport(
    db,
    exported('Pedrinho', ['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Pedrinho: tudo bem?', '01/03/2024 10:02 - Pedrinho: <Mídia oculta>', '01/03/2024 10:05 - Pedrinho: bora correr amanhã']),
    { selfName: 'Marina' },
  )
  const twin = db.prepare("SELECT id FROM messages WHERE chat_id = ? AND body = 'tudo bem?'").pluck().get(b.chatId) as number
  db.prepare("INSERT INTO sync_chats (jid, kind, selected, chat_id, match_reason) VALUES ('5511900000000@s.whatsapp.net', 'direct', 1, ?, 'ambigua')").run(b.chatId)
  db.prepare("INSERT INTO sync_messages (chat_jid, wa_id, message_id) VALUES ('5511900000000@s.whatsapp.net', 'w1', ?)").run(twin)

  assert.deepEqual([planMerge(db, b.chatId, a.chatId).moved, planMerge(db, b.chatId, a.chatId).duplicates], [1, 3])
  mergeChats(db, b.chatId, a.chatId)

  assert.equal(db.prepare('SELECT count(*) FROM chats WHERE id = ?').pluck().get(b.chatId), 0)
  assert.deepEqual(bodies(db, a.chatId), ['Marina: oi', 'Pedro Duarte: tudo bem? <Esta mensagem foi editada>', 'Pedro Duarte: <Mídia oculta>', 'Pedro Duarte: bora correr amanhã'])
  assert.equal(db.prepare('SELECT count(*) FROM participants WHERE chat_id = ?').pluck().get(a.chatId), 2)
  // the WhatsApp side now lands in the chat that stayed, on the message that stayed
  const kept = db.prepare("SELECT id FROM messages WHERE chat_id = ? AND body LIKE 'tudo bem?%'").pluck().get(a.chatId)
  assert.equal(db.prepare("SELECT message_id FROM sync_messages WHERE wa_id = 'w1'").pluck().get(), kept)
  assert.deepEqual(db.prepare('SELECT chat_id, match_reason FROM sync_chats').get(), { chat_id: a.chatId, match_reason: 'manual' })
  assert.ok(db.prepare("SELECT 1 FROM jobs WHERE chat_id = ? AND kind = 'extract' AND status = 'queued'").get(a.chatId))

  // a newer export of the chat that stayed already has the message that came in
  const again = commitImport(db, exported('Pedro Duarte', [...older, '01/03/2024 10:05 - Pedro Duarte: bora correr amanhã']), { chatId: a.chatId, selfName: 'Marina' })
  assert.equal(again.added, 0)
})

test('chats that cannot be one conversation are refused', () => {
  const db = openDb(':memory:')
  const a = commitImport(db, exported('Ana', ['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Ana: oi']), { selfName: 'Marina' })
  const g = commitImport(db, exported('Grupo', ['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Ana: oi', '01/03/2024 10:02 - Rui: oi']), { selfName: 'Marina' })
  assert.throws(() => mergeChats(db, g.chatId, a.chatId), /grupo/)
  assert.throws(() => mergeChats(db, a.chatId, a.chatId))
})

test('two chats that each had a WhatsApp conversation merge once one of them is no longer kept in sync', () => {
  const db = openDb(':memory:')
  ensureSyncSchema(db)
  const a = commitImport(db, exported('Ana', ['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Ana: oi']), { selfName: 'Marina' })
  const b = commitImport(db, exported('Ana Souza', ['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:02 - Ana Souza: tudo?']), { selfName: 'Marina' })
  const link = db.prepare("INSERT INTO sync_chats (jid, kind, selected, chat_id, match_reason) VALUES (?, 'direct', ?, ?, 'nova')")
  link.run('a@s.whatsapp.net', 1, a.chatId)
  link.run('b@s.whatsapp.net', 1, b.chatId)
  assert.throws(() => mergeChats(db, b.chatId, a.chatId), /WhatsApp/)

  // the person turns off the newer one, as the refusal asks
  db.prepare("UPDATE sync_chats SET selected = 0 WHERE jid = 'b@s.whatsapp.net'").run()
  mergeChats(db, b.chatId, a.chatId)
  assert.deepEqual(db.prepare('SELECT jid, chat_id, match_reason FROM sync_chats ORDER BY jid').all(), [
    { jid: 'a@s.whatsapp.net', chat_id: a.chatId, match_reason: 'nova' },
    { jid: 'b@s.whatsapp.net', chat_id: null, match_reason: null },
  ])
})
