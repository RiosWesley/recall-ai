import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource, previewImport } from './importer.ts'

const src = (text: string, fileName = 'Conversa do WhatsApp com Pedro.txt') =>
  fromSource({ fileName, text, chatName: 'Pedro', mediaCount: 0 })

const first = [
  '01/03/2024 10:00 - Marina: oi',
  '01/03/2024 10:00 - Pedro: kkkk',
  '01/03/2024 10:01 - Pedro: tudo bem?',
].join('\n')

// a later export: starts later (older history cut off), repeats a same-minute message, adds new ones
const second = [
  '01/03/2024 10:00 - Pedro: kkkk',
  '01/03/2024 10:00 - Pedro: kkkk',
  '01/03/2024 10:01 - Marina: no meio',
  '01/03/2024 10:01 - Pedro: tudo bem?',
  '02/03/2024 09:00 - Marina: bom dia',
].join('\n')

const order = (db: ReturnType<typeof openDb>) =>
  (db.prepare('SELECT body FROM messages ORDER BY at, ord, id').pluck().all() as string[])

test('re-importing a longer export adds only what is new, never deletes, keeps same-minute duplicates', () => {
  const db = openDb(':memory:')
  const r1 = commitImport(db, src(first), { selfName: 'Marina' })
  assert.deepEqual([r1.added, r1.alreadyPresent], [3, 0])

  const preview = previewImport(db, src(second))
  assert.equal(preview.matches[0].chatId, r1.chatId)
  assert.equal(preview.matches[0].overlap, 2)
  assert.equal(preview.selfSuggestion, 'Marina')

  const r2 = commitImport(db, src(second), { chatId: r1.chatId, selfName: null })
  assert.deepEqual([r2.added, r2.alreadyPresent], [3, 2])
  // "oi" was cut from the newer export but stays; the second "kkkk" and "no meio" land in place
  assert.deepEqual(order(db), ['oi', 'kkkk', 'kkkk', 'no meio', 'tudo bem?', 'bom dia'])

  const r3 = commitImport(db, src(second), { chatId: r1.chatId, selfName: null })
  assert.deepEqual([r3.added, r3.alreadyPresent], [0, 5])
  assert.equal(db.prepare('SELECT count(*) FROM messages').pluck().get(), 6)
})

test('the user is linked to one person; other participants stay unlinked per chat', () => {
  const db = openDb(':memory:')
  commitImport(db, src(first), { selfName: 'Marina' })
  commitImport(db, src('05/03/2024 10:00 - Marina: oi\n05/03/2024 10:00 - Pedro: oi', 'Outro.txt'), { chatName: 'Pedro trabalho', selfName: 'Marina' })
  const rows = db.prepare('SELECT display_name, person_id FROM participants ORDER BY id').all() as { display_name: string; person_id: number | null }[]
  const marinas = rows.filter((r) => r.display_name === 'Marina')
  assert.equal(marinas.length, 2)
  assert.ok(marinas.every((r) => r.person_id === marinas[0].person_id && r.person_id !== null))
  assert.ok(rows.filter((r) => r.display_name === 'Pedro').every((r) => r.person_id === null))
})
