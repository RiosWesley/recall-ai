import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { listMentioned, personFacts } from './derived.ts'
import { joinPeople, suggestJoins } from './joins.ts'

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
