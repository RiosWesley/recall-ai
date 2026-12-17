import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grounded, promptIds } from './grounding.ts'

const prompt = '[m101] 01/02/2026 10:00 Ana: oi\n[m102] 01/02/2026 10:01 Beto: tudo bem'

test('a reply citing the prompt messages is grounded; empty or made-up ids are not', () => {
  const shown = promptIds(prompt)
  assert.equal(grounded({ facts: [{ text: 'x', message_ids: [101] }], events: [{ message_ids: [102] }] }, shown), true)
  assert.equal(grounded({ facts: [{ message_ids: [] }, { message_ids: [] }], events: [] }, shown), false)
  assert.equal(grounded({ facts: [{ message_ids: [1, 2] }, { message_ids: [5] }, { message_ids: [101] }] }, shown), false)
  assert.equal(grounded({ summary: 's', message_ids: [] }, shown), false)
})

test('nothing to check is not a failure: no items, or a prompt without message ids', () => {
  assert.equal(grounded({ facts: [], events: [] }, promptIds(prompt)), true)
  assert.equal(grounded({ about: { text: 't', fact_ids: [3] } }, promptIds('Parte 1 (ids [101,102]): resumo')), true)
})
