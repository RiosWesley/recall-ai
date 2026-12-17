import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseQuery } from './query.ts'
import { rrf } from './fuse.ts'
import { toSegments } from './ask.ts'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { ftsSearch } from './fts.ts'
import { handlers } from '../indexing/handlers.ts'

const TODAY = '2026-12-16'

test('dates, "eu disse" and counting are read in code', () => {
  assert.deepEqual(parseQuery('cirurgia do joelho em maio de 2025', TODAY), {
    terms: ['cirurgia', 'joelho'],
    filters: { from: '2025-05-01', to: '2025-05-31' },
    count: null,
  })
  assert.deepEqual(parseQuery('Natal 2024', TODAY).filters, { from: '2024-01-01', to: '2024-12-31' })
  assert.deepEqual(parseQuery('viagem ano passado', TODAY).filters, { from: '2025-01-01', to: '2025-12-31' })
  assert.deepEqual(parseQuery('o que eu disse sobre o aluguel', TODAY), { terms: ['aluguel'], filters: { sender: 'self' }, count: null })
  const c = parseQuery('Quantas vezes falamos do Bolacha?', TODAY)
  assert.equal(c.count, 'bolacha')
  assert.deepEqual(c.terms, ['bolacha'])
})

test('reciprocal rank fusion favours items both rankers agree on', () => {
  const fused = rrf([[1, 2, 3], [3, 4, 1]]).map((x) => x.item)
  assert.deepEqual(fused.slice(0, 2).sort(), [1, 3])
  assert.equal(fused.length, 4)
})

test('answer citations outside the retrieved set are dropped', () => {
  const s = toSegments('Camarão [m12]. Ele é alérgico [m12][m99].\nNada mais.', new Set([12]))
  assert.deepEqual(s, [
    { text: 'Camarão.', cites: [12] },
    { text: ' Ele é alérgico.', cites: [12] },
    { text: '\nNada mais.', cites: [] },
  ])
  // a small local model writes [12] for [m12]; other brackets stay text
  assert.deepEqual(toSegments('Pagou R$ 50 [12][99]. Veja [anexo].', new Set([12])), [
    { text: 'Pagou R$ 50.', cites: [12] },
    { text: ' Veja [anexo].', cites: [] },
  ])
})

test('FTS is accent-insensitive, safe with any typed text, and honours filters', async () => {
  const db = openDb(':memory:')
  const ex = fromSource({
    fileName: 'x.txt',
    chatName: 'Família',
    mediaCount: 0,
    text: '10/03/2024 10:00 - Helena: A cirurgia é no São Lucas\n10/03/2025 10:00 - Pedro: cirurgias de novo "ok" -',
  })
  const { chatId } = commitImport(db, ex, { selfName: 'Pedro' })
  await handlers.index({ chat_id: chatId } as never, { db, engine: null, progress: () => {}, shouldStop: () => false })
  assert.equal(ftsSearch(db, ['sao'], {}).length, 1)
  assert.equal(ftsSearch(db, ['cirurgia'], {}).length, 2)
  assert.equal(ftsSearch(db, ['"xyz"', 'a-b', 'NEAR(', '*'], {}).length, 0)
  assert.equal(ftsSearch(db, ['cirurgia'], { from: '2025-01-01', to: '2025-12-31' }).length, 1)
  assert.equal(ftsSearch(db, ['cirurgia'], { sender: 'self' }).length, 1)
})
