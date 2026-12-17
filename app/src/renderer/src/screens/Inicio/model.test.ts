import { test } from 'node:test'
import assert from 'node:assert/strict'
import { monthSeries, onThisDay, since, splitEvents, suggestQuestions, until } from './model.ts'

const event = (id: string, date: string, messageIds: string[] = []) => ({ id, chatId: '1', date, title: `evento ${id}`, summary: '', messageIds, personIds: [], importance: 2 })

test('until speaks in days, then weeks, then months', () => {
  assert.equal(until('2026-12-16', '2026-12-16'), 'hoje')
  assert.equal(until('2026-12-17', '2026-12-16'), 'amanhã')
  assert.equal(until('2026-12-18', '2026-12-16'), 'em 2 dias')
  assert.equal(until('2027-01-06', '2026-12-16'), 'em 3 semanas')
  assert.equal(until('2027-06-16', '2026-12-16'), 'em 6 meses')
})

test('since counts calendar days from today, then whole months and years', () => {
  assert.equal(since('2026-12-16', '2026-12-16'), 'hoje')
  assert.equal(since('2026-12-15', '2026-12-16'), 'ontem')
  assert.equal(since('2026-11-25', '2026-12-16'), 'há 21 dias')
  assert.equal(since('2026-05-30', '2026-12-16'), 'há 6 meses')
  assert.equal(since('2024-12-15', '2026-12-16'), 'há 2 anos')
})

test('splitEvents puts today with what is coming and orders each side from now outwards', () => {
  const { upcoming, past } = splitEvents([event('1', '2026-01-10'), event('2', '2027-02-01'), event('3', '2026-12-16'), event('4', '2026-12-01')], '2026-12-16')
  assert.deepEqual(upcoming.map((e) => e.id), ['3', '2'])
  assert.deepEqual(past.map((e) => e.id), ['4', '1'])
})

test('onThisDay keeps only earlier years near the same day and anchors on the closest message', () => {
  const messages = new Map([
    ['a', { at: '2024-12-15T09:06:00' }],
    ['b', { at: '2024-12-20T10:00:00' }],
    ['c', { at: '2026-12-15T10:00:00' }],
    ['d', { at: '2025-07-01T10:00:00' }],
  ])
  const found = onThisDay([event('1', '2024-12-15', ['b', 'a']), event('2', '2026-12-15', ['c']), event('3', '2025-07-01', ['d'])], messages, '2026-12-16')
  assert.deepEqual(found.map((r) => [r.event.id, r.yearsAgo, r.anchorId]), [['1', 2, 'a']])
})

test('monthSeries fills the quiet months between the first and the last', () => {
  assert.deepEqual(monthSeries([{ month: '2025-11', count: 4 }, { month: '2026-02', count: 1 }]), [
    { month: '2025-11', count: 4 },
    { month: '2025-12', count: 0 },
    { month: '2026-01', count: 0 },
    { month: '2026-02', count: 1 },
  ])
})

test('suggestQuestions never builds a question around a phone number or a missing source', () => {
  const qs = suggestQuestions({ people: ['+55 71 9200-0000', 'Ana', 'Ana'], upcoming: [], past: [], groups: [] })
  assert.deepEqual(qs, ['O que Ana me contou por último?'])
  assert.deepEqual(suggestQuestions({ people: [], upcoming: [], past: [], groups: [] }), [])
})
