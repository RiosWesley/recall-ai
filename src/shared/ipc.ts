// The one contract between renderer and main. Channels are typed end to end:
// main registers a handler per key, the renderer calls `invoke(key, ...args)`.
import type { Api, PushEvents } from './api.ts'

export type Channel = keyof Api
export type Args<C extends Channel> = Parameters<Api[C]>
export type Result<C extends Channel> = ReturnType<Api[C]>

export interface Bridge {
  invoke<C extends Channel>(channel: C, ...args: Args<C>): Promise<Result<C>>
  on<E extends keyof PushEvents>(event: E, cb: (payload: PushEvents[E]) => void): () => void
  /** absolute path of a file dropped on the window */
  pathForFile(file: File): string
}

export const PUSH_EVENTS = ['jobs:changed', 'data:changed', 'ask:event', 'sync:changed', 'local:progress', 'engine:changed'] as const satisfies (keyof PushEvents)[]
