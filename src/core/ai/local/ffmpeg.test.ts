import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cutPoints } from './ffmpeg.ts'

test('a long voice note is cut at the last pause of each 30 s piece, and hard at 30 s when nobody pauses', () => {
  assert.deepEqual(cutPoints([], 25), [])
  // pauses at 12 s (too early), 27 s and 29.5 s, then 52 s
  assert.deepEqual(cutPoints([12, 27, 29.5, 52], 80), [29.5, 52])
  // no pause after 52 s: the last piece is cut at 30 s from there
  assert.deepEqual(cutPoints([12, 27, 29.5, 52], 100), [29.5, 52, 82])
})
