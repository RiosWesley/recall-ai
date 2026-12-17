import { test } from 'node:test'
import assert from 'node:assert/strict'
import { windows } from './windows.ts'
import { redact, twins, validateExtraction } from './enrichment.ts'
import { isNumber, validateLinks, validName } from '../people/profile.ts'
import { toSegments } from '../search/ask.ts'
import type { MessageRow } from './messages.ts'

const row = (id: number, at: string, body = 'x'.repeat(80)): MessageRow => ({ id, chat_id: 1, at, kind: 'text', body, sender: 'Ana', participant_id: 1 })
const month = (m: string, n: number, firstId: number) => Array.from({ length: n }, (_, i) => row(firstId + i, `2026-${m}-${String(1 + (i % 28)).padStart(2, '0')}T10:${String(i % 60).padStart(2, '0')}`))

test('windows read every message once, and a later import leaves earlier pieces as they were', () => {
  const march = month('03', 400, 1).sort((a, b) => a.at.localeCompare(b.at))
  const april = month('04', 20, 1000)
  const before = windows(march, 5000)
  assert.ok(before.length > 1, 'a busy month is split')
  assert.deepEqual(before.flatMap((w) => w.rows.map((r) => r.id)).sort((a, b) => a - b), march.map((r) => r.id).sort((a, b) => a - b))
  const after = windows([...march, ...april], 5000)
  assert.deepEqual(after.slice(0, before.length).map((w) => [w.key, w.rows.length]), before.map((w) => [w.key, w.rows.length]))
  assert.equal(after.at(-1)!.key, '2026-04')
})

test('extraction keeps only grounded items: unknown ids, secrets and far-off dates are dropped', () => {
  const participants = new Map([['wesley rios', 1], ['Isaaccc', 2]])
  const out = validateExtraction(
    {
      facts: [
        { about: 'Wesley', text: 'Estagia na Big por R$ 750 por mês.', category: 'trabalho', importance: 3, message_ids: [10, 99] },
        { about: 'Estêvão', text: 'Terminou o namoro com Mariele.', category: 'relacionamento', importance: 2, message_ids: [11] },
        { about: 'ele', text: 'Vai viajar.', category: 'plano', importance: 2, message_ids: [11] },
        { about: 'Isaaccc', text: `A chave é ${'sk_' + 'live_' + 'abcdefghijklmnopqrstuvwx'}.`, category: 'contato', importance: 1, message_ids: [11] },
        { about: 'Isaaccc', text: 'Sem origem.', category: 'outro', importance: 2, message_ids: [500] },
      ],
      events: [
        { date: '2027-01-28', title: 'Banca do TCC', summary: 'Marcada.', people: ['rafael'], importance: 3, message_ids: [12] },
        { date: '2031-01-01', title: 'Longe demais', summary: '', people: [], importance: 2, message_ids: [12] },
      ],
    },
    new Set([10, 11, 12]),
    participants,
    { from: '2026-12-01', to: '2026-12-14' },
  )
  assert.deepEqual(out.facts.map((f) => [f.participantId, f.subject, f.messageIds]), [
    [1, null, [10]],
    [null, 'Estêvão', [11]],
  ])
  assert.deepEqual(out.events.map((e) => e.title), ['Banca do TCC'])
})

test('a fact is only replaced by a later one, and links never point outside the group', () => {
  const facts = [
    { id: 1, text: 'Trabalha na Honda', category: 'trabalho', importance: 3, at: '2026-05-01' },
    { id: 2, text: 'Saiu da Honda, PJ na Inovatech', category: 'trabalho', importance: 3, at: '2026-08-19' },
    { id: 3, text: 'Trabalha na Honda desde março', category: 'trabalho', importance: 3, at: '2026-05-20' },
  ]
  const links = validateLinks({ replaced: [{ old: 1, new: 2 }, { old: 2, new: 1 }, { old: 1, new: 77 }], repeats: [{ id: 3, of: 1 }, { id: 3, of: 3 }] }, facts)
  assert.deepEqual(links.sort((a, b) => a.factId - b.factId), [
    { factId: 1, kind: 'replaced', otherId: 2 },
    { factId: 3, kind: 'repeat', otherId: 1 },
  ])
  // a fact that looks like a joke is set aside and replaces nothing
  const joke = validateLinks({ replaced: [{ old: 1, new: 2 }, { old: 3, new: 2 }], repeats: [], doubt: [2] }, facts)
  assert.deepEqual(joke, [{ factId: 2, kind: 'doubt', otherId: 2 }])
})

test('an answer keeps amounts whole and reads citation lists', () => {
  const s = toSegments('Você ganhava R$ 3.500 por mês [m1, m2]. Depois mudou [m3].', new Set([1, 2, 3]))
  assert.deepEqual(s, [
    { text: 'Você ganhava R$ 3.500 por mês.', cites: [1, 2] },
    { text: ' Depois mudou.', cites: [3] },
  ])
})

test('a name is only suggested for a contact saved as a number, and only if it reads like a name', () => {
  assert.equal(isNumber('+55 71 9200-8833'), true)
  assert.equal(isNumber('Isaac 2'), false)
  assert.equal(validName('Rafael Levi'), 'Rafael Levi')
  assert.equal(validName('o professor da disciplina de Sistemas Distribuídos'), null)
  assert.equal(validName(''), null)
})

test('a verification code never reaches a summary, and amounts and years stay', () => {
  assert.equal(redact('Você recebeu o código de verificação 483920 do e-mail. Pagou R$ 1500 em 2025.'), 'Você recebeu o código de verificação (omitido) do e-mail. Pagou R$ 1500 em 2025.')
  assert.equal(redact('A senha do wifi mudou em 2026.'), 'A senha do wifi mudou em 2026.')
})

test('the same happening noted twice on a day becomes one, and different things of that day stay', () => {
  const events = [
    { id: 1, date: '2024-12-15', title: 'Prova do concurso dos Correios', importance: 3, messageIds: [10, 11] },
    { id: 2, date: '2024-12-15', title: 'Prova dos Correios para carteiro', importance: 2, messageIds: [40] },
    { id: 3, date: '2024-12-15', title: 'Jantar de aniversário da mãe', importance: 2, messageIds: [50] },
    { id: 4, date: '2024-12-16', title: 'Prova do concurso dos Correios', importance: 2, messageIds: [60] },
  ]
  assert.deepEqual(twins(events), [{ keep: 1, drop: [2], messageIds: [10, 11, 40] }])
})

test('a fact written about a list of people belongs to one of them, never to a "person" named after the list', () => {
  const participants = new Map([['Ana Lima', 1], ['Bruno Reis', 2]])
  const fact = (about: string) => ({ about, text: 'Combinaram a viagem.', category: 'plano', importance: 2, message_ids: [10] })
  const out = validateExtraction({ facts: [fact('Bruno Reis, Ana Lima'), fact('Carla e Davi'), fact('Ana Lima')], events: [] }, new Set([10]), participants, { from: '2026-01-01', to: '2026-01-02' })
  assert.deepEqual(out.facts.map((f) => [f.participantId, f.subject]), [
    [2, null],
    [null, 'Carla'],
    [1, null],
  ])
})
