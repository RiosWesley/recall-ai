import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { listEvents, listMentioned, personFacts } from './derived.ts'
import { decideMentions, mentionLinksOf, mentionQuestions, undoMentions } from './mentions.ts'
import { joinPeople, suggestJoins } from './joins.ts'
import { mergeChats } from '../chats/merge.ts'

const src = (chatName: string, text: string) => fromSource({ fileName: `${chatName}.txt`, chatName, text, mediaCount: 0 })

test('a mention goes to a person only when the name is one person; namesakes stay apart until joined', () => {
  const db = openDb(':memory:')
  commitImport(db, src('Helena', '02/03/2024 09:00 - Marina: mãe?\n02/03/2024 09:01 - Helena: bolo pronto'), { selfName: 'Marina' })
  commitImport(db, src('Família', '01/03/2024 10:00 - Marina: oi\n01/03/2024 10:01 - Helena: bolo de cenoura\n01/03/2024 10:02 - Rui: oi'), { selfName: 'Marina' })
  const rui = commitImport(db, src('Rui', '03/03/2024 07:00 - Marina: bora\n03/03/2024 07:01 - Rui: a Helena passou no concurso'), { selfName: 'Marina' })
  const said = db.prepare('SELECT id FROM messages WHERE chat_id = ? ORDER BY id DESC').pluck().get(rui.chatId) as number
  db.prepare("INSERT INTO facts (chat_id, participant_id, subject, period, version, model, text, category, importance, at, source_message_ids) VALUES (?, NULL, 'Helena', '2024-03', ?, 'm', 'Passou no concurso.', 'estudo', 3, '2024-03-03', ?)").run(
    rui.chatId,
    INDEX_VERSION.extract,
    JSON.stringify([said]),
  )
  const helenas = () => (db.prepare("SELECT DISTINCT person_key FROM participant_person WHERE name = 'Helena'").pluck().all() as string[])

  // two Helenas (one per chat, not joined): the mention belongs to neither
  assert.equal(helenas().length, 2)
  assert.deepEqual(listMentioned(db).map((m) => m.name), ['Helena'])
  assert.equal(personFacts(db, helenas()[0]).length, 0)

  const s = suggestJoins(db).find((x) => x.reason === 'nome')!
  const { key } = joinPeople(db, s.keep, s.join)
  assert.deepEqual(listMentioned(db), [])
  assert.deepEqual(personFacts(db, key).map((f) => f.text), ['Passou no concurso.'])
})

test('a first name mentioned elsewhere is asked about; the answer moves facts and events, survives re-extraction and can be undone', () => {
  const db = openDb(':memory:')
  commitImport(db, src('Caio', '02/03/2024 09:00 - Marina: oi\n02/03/2024 09:01 - Caio Prates: oi!'), { selfName: 'Marina' })
  const rui = commitImport(db, src('Rui', '03/03/2024 07:00 - Marina: e o Caio?\n03/03/2024 07:01 - Rui: o Caio mudou pra Recife\n03/03/2024 07:02 - Rui: e vai casar'), { selfName: 'Marina' })
  const [m1, m2] = db.prepare('SELECT id FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT 2').pluck().all(rui.chatId) as number[]
  const extract = () => {
    db.prepare('DELETE FROM facts WHERE chat_id = ?').run(rui.chatId)
    db.prepare('DELETE FROM events WHERE chat_id = ?').run(rui.chatId)
    const fact = db.prepare("INSERT INTO facts (chat_id, participant_id, subject, period, version, model, text, category, importance, at, source_message_ids) VALUES (?, NULL, 'Caio', '2024-03', ?, 'm', ?, 'moradia', 3, '2024-03-03', ?)")
    fact.run(rui.chatId, INDEX_VERSION.extract, 'Mudou para Recife.', JSON.stringify([m2]))
    fact.run(rui.chatId, INDEX_VERSION.extract, 'Vai casar.', JSON.stringify([m1]))
    db.prepare("INSERT INTO events (chat_id, period, version, model, date, title, summary, people, importance, source_message_ids) VALUES (?, '2024-03', ?, 'm', '2024-03-03', 'Mudança', 'Mudou.', '[\"Caio\"]', 3, ?)").run(rui.chatId, INDEX_VERSION.extract, JSON.stringify([m2]))
  }
  extract()
  const caio = db.prepare("SELECT person_key FROM participant_person WHERE name = 'Caio Prates'").pluck().get() as string
  const eventHas = () => listEvents(db).some((e) => e.personKeys.includes(caio))

  // only part of the name matches: nothing is linked, a question is
  const [q] = mentionQuestions(db)
  assert.deepEqual([q.reason, q.candidates.map((c) => c.key), q.linked, q.stake], ['parte-do-nome', [caio], null, 3])
  assert.equal(personFacts(db, caio).length, 0)
  assert.equal(eventHas(), false)

  const undo = decideMentions(db, [{ chatId: q.chatId, nameKey: q.nameKey }], { kind: 'mesma', personKey: caio })
  assert.deepEqual(mentionQuestions(db), [])
  assert.deepEqual(personFacts(db, caio).map((f) => f.text).sort(), ['Mudou para Recife.', 'Vai casar.'])
  assert.deepEqual(listMentioned(db), [])
  assert.equal(eventHas(), true)

  // the chat is read again: new fact ids, same answer
  extract()
  assert.equal(personFacts(db, caio).length, 2)
  assert.deepEqual(mentionLinksOf(db, caio).map((l) => l.how), ['decidida'])

  undoMentions(db, undo)
  assert.equal(personFacts(db, caio).length, 0)
  assert.equal(mentionQuestions(db).length, 1)

  // "someone else": stays a mentioned person and is not asked again
  decideMentions(db, [{ chatId: q.chatId, nameKey: q.nameKey }], { kind: 'outra', notKeys: [caio] })
  assert.deepEqual(mentionQuestions(db), [])
  assert.deepEqual(listMentioned(db).map((m) => m.name), ['Caio'])
  assert.equal(eventHas(), false)
})

test('undoing an answer whose chat a merge took away is refused with a message, and the answer stays on the chat that remained', () => {
  const db = openDb(':memory:')
  commitImport(db, src('Caio', '02/03/2024 09:00 - Marina: oi\n02/03/2024 09:01 - Caio Prates: oi!'), { selfName: 'Marina' })
  const kept = commitImport(db, src('Rui', '03/03/2024 06:00 - Marina: bom dia\n03/03/2024 06:01 - Rui: bom dia'), { selfName: 'Marina' })
  const gone = commitImport(db, src('Rui (2)', '03/03/2024 07:00 - Marina: e o Caio?\n03/03/2024 07:01 - Rui: o Caio mudou pra Recife'), { selfName: 'Marina' })
  const said = db.prepare('SELECT max(id) FROM messages WHERE chat_id = ?').pluck().get(gone.chatId) as number
  const fact = db.prepare("INSERT INTO facts (chat_id, participant_id, subject, period, version, model, text, category, importance, at, source_message_ids) VALUES (?, NULL, 'Caio', '2024-03', ?, 'm', ?, 'moradia', 3, '2024-03-03', ?)")
  for (const text of ['Caio mudou para Recife.', 'Caio mora em Recife.']) fact.run(gone.chatId, INDEX_VERSION.extract, text, JSON.stringify([said]))
  const caio = db.prepare("SELECT person_key FROM participant_person WHERE name = 'Caio Prates'").pluck().get() as string
  const at = [{ chatId: gone.chatId, nameKey: mentionQuestions(db).find((q) => q.chatId === gone.chatId)!.nameKey }]
  decideMentions(db, at, { kind: 'nao-sei' })
  const undo = decideMentions(db, at, { kind: 'mesma', personKey: caio })

  mergeChats(db, gone.chatId, kept.chatId)
  assert.throws(() => undoMentions(db, undo), /não pode mais ser desfeita/)
  assert.deepEqual(db.prepare('SELECT chat_id, answer FROM mention_links').all(), [{ chat_id: kept.chatId, answer: 'mesma' }])
})
