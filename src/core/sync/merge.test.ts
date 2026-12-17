import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { ensureSyncSchema } from './schema.ts'
import { createContactBook } from './contacts.ts'
import { createChatRegistry } from './chats.ts'
import { createParticipantResolver } from './participants.ts'
import { createIngester } from './ingest.ts'
import type { SyncMessage } from './message.ts'
import { MEDIA_PLACEHOLDER } from './content.ts'

// Brasília, so 10:00 on the export is 13:00 UTC
const OFFSET = -180
const ts = (day: number, hh: number, mm: number, ss = 0) => Date.UTC(2024, 2, day, hh + 3, mm, ss) / 1000

function setup() {
  const db = openDb(':memory:')
  ensureSyncSchema(db)
  const contacts = createContactBook(db)
  const chats = createChatRegistry(db, contacts)
  const participantFor = createParticipantResolver(db, contacts, () => 'Marina')
  const ingest = createIngester(db, { participantFor, offset: () => OFFSET })
  const run = Number(db.prepare("INSERT INTO sync_runs (trigger, started_at) VALUES ('manual', '2024-03-02T00:00:00Z')").run().lastInsertRowid)
  const importText = (text: string, chatName: string, chatId?: number) =>
    commitImport(db, fromSource({ fileName: `Conversa do WhatsApp com ${chatName}.txt`, text, chatName, mediaCount: 0 }), { chatId, selfName: 'Marina' })
  return { db, contacts, chats, ingest, run, importText }
}

const msg = (chatJid: string, waId: string, t: number, body: string, from: string | null, extra: Partial<SyncMessage> = {}): SyncMessage => ({
  chatJid,
  waId,
  ts: t,
  body,
  kind: 'text',
  mediaType: null,
  fromMe: from === null,
  senderJid: from,
  pushName: null,
  ...extra,
})

const bodies = (db: ReturnType<typeof openDb>, chatId: number) =>
  db.prepare("SELECT p.display_name || ': ' || m.body FROM messages m JOIN participants p ON p.id = m.participant_id WHERE m.chat_id = ? ORDER BY m.at, m.ord, m.id").pluck().all(chatId)

const JOAO = '551187654321@s.whatsapp.net' // an older account: no added 9 in the id

test('a direct chat exported with a bare number merges by phone, and nothing already imported comes in twice', () => {
  const { db, contacts, chats, ingest, run, importText } = setup()
  const exported = [
    '01/03/2024 10:00 - Marina: oi',
    '01/03/2024 10:00 - +55 11 98765-4321: kkkk',
    '01/03/2024 10:01 - +55 11 98765-4321: tudo bem? <Esta mensagem foi editada>',
    '01/03/2024 10:02 - Marina: <Mídia oculta>',
  ].join('\n')
  const imported = importText(exported, '+55 11 98765-4321')

  contacts.upsert({ id: JOAO, notify: 'João' })
  chats.record([{ jid: JOAO, lastAt: ts(1, 10, 5) }])
  chats.choose(JOAO, true)
  assert.deepEqual([chats.get(JOAO)?.chatId, chats.get(JOAO)?.reason], [imported.chatId, 'telefone'])

  const synced = [
    msg(JOAO, 'w1', ts(1, 10, 0, 5), 'oi', null),
    msg(JOAO, 'w2', ts(1, 10, 0, 20), 'kkkk', JOAO),
    msg(JOAO, 'w3', ts(1, 10, 1, 2), 'tudo bem?', JOAO),
    msg(JOAO, 'w4', ts(1, 10, 2, 9), MEDIA_PLACEHOLDER, null, { kind: 'media', mediaType: 'image' }),
    msg(JOAO, 'w5', ts(1, 10, 5, 0), 'bom dia', JOAO),
  ]
  assert.deepEqual(ingest(imported.chatId, synced, run), { added: 1, merged: 4 })
  // the same batch again, e.g. history and live delivery overlapping
  assert.deepEqual(ingest(imported.chatId, synced, run), { added: 0, merged: 0 })
  assert.deepEqual(bodies(db, imported.chatId), [
    'Marina: oi',
    '+55 11 98765-4321: kkkk',
    '+55 11 98765-4321: tudo bem? <Esta mensagem foi editada>',
    `Marina: ${MEDIA_PLACEHOLDER}`,
    '+55 11 98765-4321: bom dia',
  ])
  assert.equal(db.prepare('SELECT count(*) FROM participants WHERE chat_id = ?').pluck().get(imported.chatId), 2)

  // a later export of the same chat recognises what the connection brought
  const later = importText(`${exported}\n01/03/2024 10:05 - +55 11 98765-4321: bom dia\n01/03/2024 10:06 - Marina: até`, '+55 11 98765-4321', imported.chatId)
  assert.deepEqual([later.added, later.alreadyPresent], [1, 5])
})

test('two identical messages in one minute: the one the file has is linked, the other is added', () => {
  const { db, contacts, chats, ingest, run, importText } = setup()
  const imported = importText('01/03/2024 10:00 - Marina: oi\n01/03/2024 10:00 - Pedro Alves: kkkk', 'Pedro Alves')
  contacts.upsert({ id: '5521912345678@s.whatsapp.net', name: 'Pedro Alves' })
  chats.record([{ jid: '5521912345678@s.whatsapp.net' }])
  chats.choose('5521912345678@s.whatsapp.net', true)
  assert.equal(chats.get('5521912345678@s.whatsapp.net')?.reason, 'nome')
  const pedro = '5521912345678@s.whatsapp.net'
  const r = ingest(imported.chatId, [msg(pedro, 'a', ts(1, 10, 0, 10), 'kkkk', pedro), msg(pedro, 'b', ts(1, 10, 0, 40), 'kkkk', pedro)], run)
  assert.deepEqual(r, { added: 1, merged: 1 })
  assert.deepEqual(bodies(db, imported.chatId), ['Marina: oi', 'Pedro Alves: kkkk', 'Pedro Alves: kkkk'])
})

test('recent messages outrank a renamed group; equal names never guess', () => {
  const { db, contacts, chats, importText } = setup()
  const group = importText(
    ['01/03/2024 07:00 - Marina: bora?', '01/03/2024 07:01 - Lia: bora', '01/03/2024 07:02 - Caio: 6h na praça', '01/03/2024 07:03 - Marina: fechado'].join('\n'),
    'Corrida de domingo',
  )
  chats.record([{ jid: '120363000000000009@g.us', name: 'Corrida 2025' }])
  chats.choose('120363000000000009@g.us', true, [
    { at: '2024-03-01T07:01', body: 'bora' },
    { at: '2024-03-01T07:02', body: '6h na praça' },
  ])
  assert.deepEqual([chats.get('120363000000000009@g.us')?.chatId, chats.get('120363000000000009@g.us')?.reason], [group.chatId, 'mensagens'])

  // two separate exports both called "Ana": the contact named Ana matches neither for sure
  importText('02/03/2024 10:00 - Marina: oi\n02/03/2024 10:00 - Ana: oi', 'Ana')
  importText('03/03/2024 10:00 - Marina: olá\n03/03/2024 10:00 - Ana: olá', 'Ana')
  const ana = '5531999990000@s.whatsapp.net'
  contacts.upsert({ id: ana, name: 'Ana' })
  chats.record([{ jid: ana }])
  chats.choose(ana, true)
  assert.deepEqual([chats.get(ana)?.chatId, chats.get(ana)?.reason], [null, 'ambigua'])
  const created = chats.ensureChat(ana)
  assert.equal(db.prepare('SELECT name FROM chats WHERE id = ?').pluck().get(created), 'Ana')
  // a merged chat is never offered to a second conversation
  chats.record([{ jid: '120363000000000010@g.us', name: 'Corrida de domingo' }])
  chats.choose('120363000000000010@g.us', true)
  assert.equal(chats.get('120363000000000010@g.us')?.reason, 'nova')
})

test('in a group, senders map to the names the export used, and new ones get a participant', () => {
  const { db, contacts, chats, ingest, run, importText } = setup()
  const group = importText(['01/03/2024 07:00 - Marina: bora?', '01/03/2024 07:01 - Lia Prado: bora', '01/03/2024 07:02 - +55 11 91111-2222: eu vou'].join('\n'), 'Corrida')
  const g = '120363000000000011@g.us'
  chats.record([{ jid: g, name: 'Corrida' }])
  chats.choose(g, true)
  contacts.upsert({ id: '5511933334444@s.whatsapp.net', name: 'Lia Prado' })
  contacts.upsert({ id: '7788@lid', phoneNumber: '5511911112222@s.whatsapp.net' })
  const r = ingest(
    group.chatId,
    [
      msg(g, 'x1', ts(2, 7, 0), 'domingo de novo?', '5511933334444@s.whatsapp.net'),
      msg(g, 'x2', ts(2, 7, 1), 'sim', contacts.canonical('7788@lid')),
      msg(g, 'x3', ts(2, 7, 2), 'posso ir?', '5511955556666@s.whatsapp.net', { pushName: 'Téo' }),
      msg(g, 'x4', ts(2, 7, 3), 'claro', null),
    ],
    run,
  )
  assert.deepEqual(r, { added: 4, merged: 0 })
  assert.deepEqual(bodies(db, group.chatId).slice(3), ['Lia Prado: domingo de novo?', '+55 11 91111-2222: sim', '+55 11 95555-6666: posso ir?', 'Marina: claro'])
  assert.equal(db.prepare('SELECT count(*) FROM participants WHERE chat_id = ?').pluck().get(group.chatId), 4)
})

test('a conversation first seen by its privacy id moves to the phone number once WhatsApp reveals it', () => {
  const { contacts, chats, ingest, run } = setup()
  const lid = '4455667788@lid'
  const phone = '5511977776666@s.whatsapp.net'
  contacts.upsert({ id: lid, notify: 'Bia' })
  chats.record([{ jid: lid }])
  chats.choose(lid, true)
  const chatId = chats.ensureChat(lid)
  assert.deepEqual(ingest(chatId, [msg(lid, 'm1', ts(4, 9, 0), 'oi', lid)], run), { added: 1, merged: 0 })

  contacts.learn(lid, phone)
  assert.equal(contacts.canonical(lid), phone)
  assert.deepEqual([chats.get(phone)?.chatId, chats.get(phone)?.selected, chats.get(lid)], [chatId, true, null])
  assert.equal(contacts.get(lid).notify, 'Bia')
  // the same message delivered again under the phone jid is recognised
  assert.deepEqual(ingest(chatId, [msg(phone, 'm1', ts(4, 9, 0), 'oi', phone)], run), { added: 0, merged: 0 })
})

test('when both ids of a person already had a conversation, the synced one keeps its link and selection under the phone number', () => {
  const { contacts, chats, ingest, run } = setup()
  const lid = '4455667788@lid'
  const phone = '5511977776666@s.whatsapp.net'
  // WhatsApp listed the same person twice: the privacy id (chosen and synced) and the phone number (never chosen)
  chats.record([{ jid: lid }, { jid: phone }])
  chats.choose(lid, true)
  const chatId = chats.ensureChat(lid)
  ingest(chatId, [msg(lid, 'm1', ts(4, 9, 0), 'oi', lid)], run)

  contacts.learn(lid, phone)
  // new messages arrive under the phone number: that conversation must be the synced one
  assert.deepEqual([chats.get(phone)?.chatId, chats.get(phone)?.selected, chats.get(lid)], [chatId, true, null])
  assert.ok(chats.selectedJids().has(phone))
  assert.deepEqual(ingest(chatId, [msg(phone, 'm2', ts(4, 9, 5), 'tudo certo?', phone)], run), { added: 1, merged: 0 })
})
