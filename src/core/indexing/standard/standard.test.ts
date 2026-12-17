import { test } from 'node:test'
import assert from 'node:assert/strict'
import { callName, tidyDates, tidySentence } from './text.ts'
import { planCategory, tidyBio, tidyFact, tidyTitle } from './facts.ts'
import { factTwins, type FactCopy } from './duplicates.ts'
import { applyStandardized, keepsMeaning } from './standardize.ts'
import { factBreaks } from './check.ts'

const voice = { subject: 'Ana', self: 'Bruno' }

test('a fact is tidied to the standard form without changing what it says', () => {
  assert.equal(tidyFact('  - você começou o estágio na Tux em 2025-03-12 , por R$750 por mês!  ', voice), 'Bruno começou o estágio na Tux em 12/03/2025, por R$ 750 por mês.')
  assert.equal(tidyFact('Ela trabalha na Tux — como designer', voice), 'Ana trabalha na Tux, como designer.')
  assert.equal(tidyFact('"Ana passou na prova."', voice), 'Ana passou na prova.')
  // a field of the answer copied into the text by a small model
  assert.equal(tidyFact('Ana mostrou um desenho da filha (importância 1).', voice), 'Ana mostrou um desenho da filha.')
  // plural "vocês" is not the exporter, and a word that only contains "vc" is left alone
  assert.equal(tidySentence('Ana chamou vocês para a festa da vcx', 'Bruno'), 'Ana chamou vocês para a festa da vcx.')
  assert.equal(tidyDates('em 5/3/25 e 31/02/2025 e 40/13/2025'), 'em 05/03/2025 e 31/02/2025 e 40/13/2025')
})

test('names: first name capitalised, the full name only when two people share the first one', () => {
  assert.equal(callName('ana souza', ['ana souza', 'bruno lima']), 'Ana')
  assert.equal(callName('ana souza', ['ana souza', 'ana lima']), 'Ana Souza')
  assert.equal(callName('+55 11 91234-5678'), '+55 11 91234-5678')
})

test('a fact worded as a plan is filed as a plan; titles and bios follow the standard', () => {
  assert.equal(planCategory('Ana planeja comprar uma moto.', 'posse', 'Ana'), 'plano')
  assert.equal(planCategory('Ana comprou uma moto.', 'posse', 'Ana'), 'posse')
  assert.equal(tidyTitle('Sua prova do concurso.', 'Bruno'), 'Prova do concurso de Bruno')
  assert.equal(tidyBio('Ana mora em Recife (69) e trabalha na Tux (12, 34).', null), 'Ana mora em Recife e trabalha na Tux.')
  assert.equal(tidyBio('Você trabalha na Tux. Mora em Recife! Gosta de café. Tem um gato. Joga bola', 'Bruno'), 'Bruno trabalha na Tux. Mora em Recife. Gosta de café. Tem um gato.')
})

const copy = (id: number, text: string, extra: Partial<FactCopy> = {}): FactCopy => ({ id, owner: 'p1', period: '2025-03', text, category: 'trabalho', importance: 2, at: '2025-03-10', messageIds: [id * 10], ...extra })

test('copies of one fact merge into the earliest row, with the best wording and every source message', () => {
  const merges = factTwins([
    copy(1, 'Ana trabalha na Tux como designer.', { period: '2025-04', at: '2025-04-02', messageIds: [40] }),
    copy(2, 'Ana trabalha como designer na empresa Tux.', { period: '2025-03', importance: 3, messageIds: [12, 13] }),
    copy(3, 'Ana trabalha na Tux como designer.', { period: '2025-05', at: '2025-05-01', messageIds: [55] }),
  ])
  assert.equal(merges.length, 1)
  assert.equal(merges[0].keep, 2, 'the row of the earliest piece stays')
  assert.deepEqual(merges[0].drop.sort(), [1, 3])
  assert.deepEqual(merges[0].messageIds, [12, 13, 40, 55])
  assert.equal(merges[0].importance, 3)
  assert.equal(merges[0].at, '2025-03-10')
  assert.equal(merges[0].text, 'Ana trabalha como designer na empresa Tux.')
})

test('facts that only look alike stay apart: other numbers, a turn of meaning, another person or another subject', () => {
  const none = (facts: FactCopy[]) => assert.deepEqual(factTwins(facts), [])
  none([copy(1, 'Ana ganha R$ 750 por mês no estágio da Tux.'), copy(2, 'Ana ganha R$ 900 por mês no estágio da Tux.')])
  none([copy(1, 'Ana trabalha na Tux como designer júnior.'), copy(2, 'Ana não trabalha na Tux como designer júnior.')])
  none([copy(1, 'Ana trabalha na Tux como designer.'), copy(2, 'Ana trabalha na Tux como designer.', { owner: 'p2' })])
  none([copy(1, 'Ana planeja comprar uma moto usada.', { category: 'plano' }), copy(2, 'Ana comprou uma moto usada.', { category: 'posse' })])
})

test('a standardising rewrite is taken only when it keeps numbers and brings no new name', () => {
  assert.ok(keepsMeaning('Você recebeu R$ 1.200 do freela em 2025-03-12.', 'Bruno recebeu R$ 1200 do freela em 12/03/2025.', ['Bruno']))
  assert.ok(!keepsMeaning('Você recebeu R$ 1.200 do freela.', 'Bruno recebeu R$ 1.300 do freela.', ['Bruno']))
  assert.ok(!keepsMeaning('Começou o estágio.', 'Ana começou o estágio na Tux com Carla.', ['Ana']))
  const out = { facts: [{ id: 7, text: 'Ana começou o estágio na Tux com Carla.', category: 'trabalho' }, { id: 8, text: 'Ana planeja mudar para Recife.', category: 'moradia' }], events: [] }
  const std = applyStandardized(out, [{ id: 7, about: 'Ana', category: 'trabalho', text: 'começou o estágio' }, { id: 8, about: 'Ana', category: 'moradia', text: 'Planeja mudar para Recife' }, { id: 9, about: 'Ana', category: 'x', text: 'você ajudou ela' }], [], () => voice, 'Bruno', ['Ana', 'Bruno'])
  assert.equal(std.refused, 1)
  assert.equal(std.facts.get(7)!.text, 'Começou o estágio.', 'refused: the old text stays, tidied')
  assert.deepEqual(std.facts.get(8), { text: 'Ana planeja mudar para Recife.', category: 'plano' })
  assert.deepEqual(std.facts.get(9), { text: 'Bruno ajudou ela.', category: 'outro' }, 'missing from the reply: tidied by code')
})

test('the uniformity check names the rules a fact breaks', () => {
  assert.deepEqual(factBreaks({ text: 'Ana trabalha na Tux como designer desde março de 2025.', category: 'trabalho' }, 'Ana Souza'), [])
  assert.deepEqual(factBreaks({ text: 'Você começou o estágio ontem', category: 'trabalho' }, 'Ana').sort(), ['data', 'forma', 'nome', 'pessoa'])
  assert.deepEqual(factBreaks({ text: 'Ana planeja viajar. Bruno vai junto.', category: 'outro' }, 'Ana').sort(), ['categoria', 'frase'])
})
