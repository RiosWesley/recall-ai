import { useRef } from 'react'
import type { UiJob } from '../../../shared/api'

/**
 * Progress over the whole run instead of over the current job: jobs finished before
 * the queue last went idle belong to earlier runs and are left out.
 * ponytail: every job weighs the same; weigh by total units if the bar moves unevenly.
 */
export function useBatchProgress(jobs: UiJob[]) {
  const before = useRef(new Set<number>())
  const active = jobs.filter((j) => j.status === 'running' || j.status === 'queued')
  const done = jobs.filter((j) => j.status === 'done')
  if (!active.length) before.current = new Set(done.map((j) => j.id))
  const finished = done.filter((j) => !before.current.has(j.id)).length
  const total = finished + active.length
  const running = active.find((j) => j.status === 'running')
  return {
    step: Math.min(finished + 1, total),
    total,
    pct: total ? Math.round(((finished + (running?.progress ?? 0)) / total) * 100) : 0,
  }
}
