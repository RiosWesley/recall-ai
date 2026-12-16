import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db/open.ts'
import { commitImport, fromSource } from '../import/importer.ts'
import { addCase, deleteCase, listCases, resolveTargets } from './cases.ts'
import { compareRanks, firstRank, metrics } from './metrics.ts'

const src = (text: string) => fromSource({ fileName: 'Conversa do WhatsApp com Pedro.txt', text, chatName: 'Pedro', mediaCount: 0 })

test('a marked answer is found again after the chat is imported anew, where every message id differs', () => {
  const before = openDb(':memory:')
  commitImport(before, src(['01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Pedro: o remédio é losartana'].join('\n')), { selfName: 'Marina' })
  const target = before.prepare("SELECT id FROM messages WHERE body LIKE '%losartana%'").pluck().get() as number
  addCase(before, '  Que remédio o Pedro toma? ', [target], '2026-12-16')
  addCase(before, 'Que remédio o Pedro toma?', [target], '2026-12-17') // same question and message: still one case, one target
  const [c] = listCases(before)
  assert.deepEqual({ ...c, targets: c.targets.length }, { id: 1, question: 'Que remédio o Pedro toma?', createdOn: '2026-12-16', targets: 1 })

  // a longer export, imported into a fresh database: older lines first, so ids shift
  const after = openDb(':memory:')
  commitImport(after, src(['28/02/2024 09:00 - Pedro: bom dia', '28/02/2024 09:05 - Marina: oi', '01/03/2024 10:00 - Marina: oi', '01/03/2024 10:01 - Pedro: o remédio é losartana'].join('\n')), { selfName: 'Marina' })
  const [found] = resolveTargets(after, c.targets)
  assert.notEqual(found, target)
  assert.equal(after.prepare('SELECT body FROM messages WHERE id = ?').pluck().get(found), 'o remédio é losartana')
  assert.deepEqual(resolveTargets(after, ['identidade-que-nao-existe']), [])

  // a deleted case's id is never reused: a saved baseline keeps meaning the same question
  deleteCase(before, c.id)
  assert.equal(addCase(before, 'Outra pergunta', [target], '2026-12-18'), 2)
})

test('recall@k and MRR count a missing target as a miss; compare sorts cases into better, worse, added, removed', () => {
  assert.equal(firstRank([7, 3, 9], (x) => x === 9), 3)
  assert.equal(firstRank([7, 3], (x) => x === 9), null)
  assert.deepEqual(metrics([1, 3, 7, null]), { n: 4, r1: 0.25, r5: 0.5, r10: 0.75, mrr: (1 + 1 / 3 + 1 / 7) / 4 })
  assert.deepEqual(metrics([]), { n: 0, r1: 0, r5: 0, r10: 0, mrr: 0 })
  assert.deepEqual(compareRanks({ 1: 3, 2: null, 3: 1, 4: 2, 5: 1 }, { 1: 1, 2: 8, 3: null, 4: 2, 6: 1 }), {
    better: [{ id: 1, from: 3, to: 1 }, { id: 2, from: null, to: 8 }],
    worse: [{ id: 3, from: 1, to: null }],
    added: [6],
    removed: [5],
  })
})
