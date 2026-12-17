import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MODES } from '../../../../shared/engineModes.ts'
import type { EngineMode, UiMachine } from '../../../../shared/api.ts'
import { rankModes } from './recommend.ts'
import { creditText, messagesFor } from './credit.ts'

const GB = 1e9
const need: Record<EngineMode, number> = { economico: 1.1 * GB, nuvem: 0, misto: 1.1 * GB, local: 7 * GB }
const machine = (p: Partial<UiMachine>): UiMachine => ({ gpu: null, vramBytes: null, ramBytes: 16 * GB, freeBytes: 200 * GB, ...p })
const order = (m: UiMachine, n = need) => rankModes(MODES, m, n).map((f) => `${f.info.mode}:${f.fit}`)

test('without an NVIDIA card the economical mode leads and local is last, marked as struggling', () => {
  assert.deepEqual(order(machine({})), ['economico:recomendado', 'nuvem:bom', 'misto:bom', 'local:fraco'])
})

test('a card with 8 GB makes local a good choice; one with 4 GB does not', () => {
  assert.deepEqual(order(machine({ gpu: 'NVIDIA GeForce RTX 3070', vramBytes: 8 * 2 ** 30 })), ['economico:recomendado', 'nuvem:bom', 'misto:bom', 'local:bom'])
  const small = rankModes(MODES, machine({ gpu: 'NVIDIA GeForce GTX 1650', vramBytes: 4 * 2 ** 30 }), need).find((f) => f.info.mode === 'local')!
  assert.equal(small.fit, 'fraco')
  assert.equal(small.why, 'Pouca memória de vídeo')
})

test('with no room for the downloads the cloud mode is recommended instead', () => {
  assert.deepEqual(order(machine({ freeBytes: 2.5 * GB })), ['nuvem:recomendado', 'economico:fraco', 'misto:fraco', 'local:fraco'])
  // already downloaded: nothing to fit
  assert.equal(order(machine({ freeBytes: 2.5 * GB }), { ...need, economico: 0 })[0], 'economico:recomendado')
})

test('US$ 5 buys the measured range of messages, rounded down, and halves when the Gemini price doubles', () => {
  assert.deepEqual(messagesFor('economico', '2026-12-17'), { lo: 100_000, hi: 200_000 })
  assert.equal(messagesFor('local', '2026-12-17'), null)
  const now = messagesFor('nuvem', '2026-12-17')!
  const later = messagesFor('nuvem', '2027-02-01')!
  assert.ok(later.hi <= now.hi / 2 + 5000 && later.hi < now.hi)
  assert.equal(creditText('economico', '2026-12-17'), 'US$ 5 de crédito dão para cerca de 100 a 200 mil mensagens.')
  assert.match(creditText('nuvem', '2026-12-17')!, /01\/01\/2027/)
})
