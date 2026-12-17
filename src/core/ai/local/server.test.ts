import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitOrphans } from './server.ts'

test('only servers whose Recall is gone are stopped; another Recall running keeps its servers', () => {
  const running = new Set([100, 200])
  const { stop, keep } = splitOrphans(
    [
      { pid: 1, parent: 100 }, // this app
      { pid: 2, parent: 200 }, // another Recall open at the same time
      { pid: 3, parent: 300 }, // an app that was killed
      { pid: 4 }, // written by an older version, which recorded no parent
    ],
    (pid) => running.has(pid),
  )
  assert.deepEqual(stop.map((r) => r.pid), [3, 4])
  assert.deepEqual(keep.map((r) => r.pid), [1, 2])
})
