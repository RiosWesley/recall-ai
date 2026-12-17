import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sentences } from './sentences.ts'

test('a summary splits at sentence ends, never inside numbers or accented starts', () => {
  assert.deepEqual(sentences('Ana recebe R$ 1.500 por mês. É sua colega desde 2024. Hoje mora em Feira de Santana.'), [
    'Ana recebe R$ 1.500 por mês.',
    'É sua colega desde 2024.',
    'Hoje mora em Feira de Santana.',
  ])
  assert.deepEqual(sentences('Uma frase só'), ['Uma frase só'])
})
