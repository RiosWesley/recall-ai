// Bounds the bytes held in memory at once by calls running in parallel: a call waits until what it
// needs fits under the limit. A single request bigger than the limit runs alone.

export interface ByteGate {
  /** resolves once `bytes` fit; call the returned function when they are no longer held */
  acquire(bytes: number): Promise<() => void>
}

export function createByteGate(limit: number): ByteGate {
  let held = 0
  const waiting: { bytes: number; go: () => void }[] = []
  const fits = (bytes: number) => held === 0 || held + bytes <= limit
  const wake = () => {
    // first come, first served: a big file is not starved by small ones behind it
    while (waiting.length && fits(waiting[0].bytes)) {
      const next = waiting.shift()!
      held += next.bytes
      next.go()
    }
  }
  return {
    async acquire(bytes) {
      if (!waiting.length && fits(bytes)) held += bytes
      else await new Promise<void>((go) => waiting.push({ bytes, go }))
      let released = false
      return () => {
        if (released) return
        released = true
        held -= bytes
        wake()
      }
    },
  }
}
