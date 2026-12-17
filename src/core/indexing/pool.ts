/**
 * Runs `fn` over the items a few at a time; stops taking new ones when the job is paused or one
 * item failed, and waits for the ones in flight before reporting the first failure (so nothing
 * keeps calling the engine for a job that already failed).
 */
export async function pool<T>(items: T[], size: number, shouldStop: () => boolean, fn: (item: T) => Promise<void>) {
  let next = 0
  let failure = null as { err: unknown } | null
  const worker = async () => {
    while (next < items.length && !shouldStop() && !failure) {
      try {
        await fn(items[next++])
      } catch (err) {
        failure ??= { err }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker))
  if (failure) throw failure.err
}
