import { test } from 'node:test'
import assert from 'node:assert/strict'
import { daysAround, readable, recentChanges } from './home.ts'

const fact = (id: string, at: string, replacedBy: string | null = null) => ({ id, chatId: '1', text: `fato ${id}`, messageIds: ['1'], at, category: 'plano', replacedBy })

test('daysAround crosses the end of a month and of a year', () => {
  assert.deepEqual(daysAround('2026-12-30', 2), ['12-28', '12-29', '12-30', '12-31', '01-01'])
})

test('readable keeps sentences and drops links, answer keys and numbers', () => {
  assert.equal(readable('Depois disso eu comecei a pensar em mudar de emprego'), true)
  assert.equal(readable('olha isso aqui que eu achei ontem https://exemplo.com/pagina'), false)
  assert.equal(readable('Questão Alternativa 1 A 2 A 3 B 4 C 5 C 6 D 7 B 8 D 9 A 10 D'), false)
  assert.equal(readable('tudo bem'), false)
})

test('recentChanges shows the last step of a chain once, newest first, and skips a replacement that is not shown', () => {
  const changes = recentChanges([
    { personId: 'p1', facts: [fact('1', '2026-01-01', '2'), fact('2', '2026-02-01', '3'), fact('3', '2026-03-01'), fact('9', '2026-01-01', '404')] },
    { personId: 'p2', facts: [fact('4', '2026-05-01', '5'), fact('5', '2026-06-01'), fact('6', '2026-05-15', '5')] },
  ])
  assert.deepEqual(changes.map((c) => [c.personId, c.before.id, c.after.id]), [['p2', '4', '5'], ['p1', '2', '3']])
})
