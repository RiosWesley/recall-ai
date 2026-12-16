import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { ftsSearch } from '../search/fts.ts'
import { handlers } from '../indexing/handlers.ts'
import { listPeople, personFilter } from './identity.ts'
import { dismissPair, joinPeople, namePerson, phoneKey, separate, suggestJoins, undoJoin } from './joins.ts'

const src = (chatName: string, text: string) => fromSource({ fileName: `${chatName}.txt`, chatName, text, mediaCount: 0 })

const family = ['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Helena Duarte: bolo de cenoura', '01/03/2024 10:02 - ‪+55 11 98765-4321‬: oi gente'].join('\n')
const helena = ['02/03/2024 09:00 - Marina: mãe?', '02/03/2024 09:01 - helena duarte: bolo pronto'].join('\n')
const run = ['03/03/2024 07:00 - Marina: bora', '03/03/2024 07:01 - 11 8765-4321: bora correr'].join('\n')
const index = (db: ReturnType<typeof openDb>, chatId: number) => handlers.index({ chat_id: chatId } as never, { db, engine: null, progress: () => {}, shouldStop: () => false })

test('joins are suggested on name or phone, applied only when confirmed, and survive re-import', async () => {
  const db = openDb(':memory:')
  const fam = commitImport(db, src('Família', family), { selfName: 'Marina' })
  const hel = commitImport(db, src('Helena', helena), { selfName: 'Marina' })
  commitImport(db, src('Corrida', run), { selfName: 'Marina' })
  assert.equal(phoneKey('‪+55 11 98765-4321‬'), phoneKey('11 8765-4321'))

  // nothing is joined until the user says so
  const people = () => listPeople(db).filter((p) => !p.isSelf)
  assert.equal(people().length, 4)
  const s = suggestJoins(db)
  assert.deepEqual(s.map((x) => x.reason).sort(), ['nome', 'telefone'])

  const byName = s.find((x) => x.reason === 'nome')!
  const { key, undo } = joinPeople(db, byName.keep, byName.join)
  assert.equal(people().length, 3)
  assert.equal(people().find((p) => p.key === key)!.messages, 2)

  // a person filter covers every chat the person is in
  for (const c of [fam.chatId, hel.chatId]) await index(db, c)
  assert.equal(ftsSearch(db, ['bolo'], personFilter(db, key)).length, 2)
  // an old participant key still means the joined person
  assert.deepEqual(personFilter(db, `p${byName.pair[0]}`), personFilter(db, key))

  // turning a suggestion down is remembered
  const byPhone = suggestJoins(db).find((x) => x.reason === 'telefone')!
  dismissPair(db, byPhone.pair)
  assert.equal(suggestJoins(db).length, 0)

  // re-importing a longer export keeps the join and counts the new messages under it
  commitImport(db, src('Helena', `${helena}\n04/03/2024 09:00 - helena duarte: e o bolo?`), { chatId: hel.chatId, selfName: null })
  assert.equal(people().find((p) => p.key === key)!.messages, 3)
  assert.equal(suggestJoins(db).length, 0)

  // undo restores both participants exactly
  undoJoin(db, undo)
  assert.equal(people().length, 4)
  assert.equal(suggestJoins(db).filter((x) => x.reason === 'nome').length, 1)

  // a third chat with the same name: one suggestion per extra person, all against the most present one
  commitImport(db, src('Bolo', ['05/03/2024 10:00 - Marina: e aí', '05/03/2024 10:01 - Helena Duarte: oi'].join('\n')), { selfName: 'Marina' })
  const three = suggestJoins(db).filter((x) => x.reason === 'nome')
  assert.equal(three.length, 2)
  assert.equal(new Set(three.map((x) => x.keep)).size, 1)
})

test('a phone number can be named, and a joined chat can be separated again', () => {
  const db = openDb(':memory:')
  commitImport(db, src('Família', family), { selfName: 'Marina' })
  commitImport(db, src('Corrida', run), { selfName: 'Marina' })
  const phone = listPeople(db).find((p) => p.name.includes('98765'))!
  const named = namePerson(db, phone.key, 'Tia Cida')
  const other = listPeople(db).find((p) => p.name === '11 8765-4321')!
  const { key } = joinPeople(db, named, other.key)
  const cida = listPeople(db).find((p) => p.key === key)!
  assert.equal(cida.name, 'Tia Cida')
  assert.equal(cida.chatIds.length, 2)

  separate(db, other.participantIds[0])
  assert.equal(listPeople(db).find((p) => p.key === key)!.chatIds.length, 1)
  const self = listPeople(db).find((p) => p.isSelf)!
  assert.throws(() => separate(db, self.participantIds[0]))
})
