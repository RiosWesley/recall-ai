// The IPC channels of the AI engine: key, mode, connection test and the local engine's downloads.
import { createGemini } from '../core/ai/gemini.ts'
import { ENGINE_MODES, type EngineMode } from '../core/ai/mode.ts'
import { usageRecorder } from '../core/ai/usage.ts'
import type { Db } from '../core/db/open.ts'
import type { Api } from '../shared/api.ts'
import type { EngineHolder } from './engineHolder.ts'
import type { KeyStore } from './engineKey.ts'
import type { LocalService } from './engineLocal.ts'

export type EngineChannels = 'engine:setKey' | 'engine:clearKey' | 'engine:test' | 'engine:setMode' | 'local:status' | 'local:install' | 'local:cancel' | 'local:remove'

type Handlers = { [C in EngineChannels]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> | Promise<ReturnType<Api[C]>> }

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

export function engineHandlers(d: { db: Db; holder: EngineHolder; keys: KeyStore; local: LocalService }): Handlers {
  const { holder, keys, local } = d

  /** One small call to each place the mode uses: an embedding costs a fraction of a cent on Gemini and nothing here. */
  async function test(): Promise<{ ok: boolean; message: string }> {
    const s = holder.status()
    const engine = holder.get()
    if (!engine) return { ok: false, message: s.waiting ?? 'O motor não está pronto.' }
    const parts: string[] = []
    try {
      if (s.mode !== 'local') {
        await createGemini(keys.get()!, usageRecorder(d.db)).embed(['teste de conexão'], 'query', 'teste')
        parts.push('Gemini respondeu')
      }
      if (s.routes.some((r) => r.where === 'local')) {
        // starts the local search model when it is not running yet: a few seconds the first time
        await engine.embed(['teste de conexão'], 'query', 'teste')
        parts.push('o motor local respondeu')
      }
      const text = parts.join(' e ')
      return { ok: true, message: `${text[0].toUpperCase()}${text.slice(1)}.` }
    } catch (err) {
      return { ok: false, message: message(err) }
    }
  }

  return {
    'engine:setKey'(key: string) {
      keys.save(key)
      holder.changed()
      return holder.status()
    },
    'engine:clearKey'() {
      keys.clear()
      holder.changed()
      return holder.status()
    },
    'engine:test': test,
    async 'engine:setMode'(mode: EngineMode) {
      if (!ENGINE_MODES.includes(mode)) throw new Error('Modo de motor desconhecido.')
      await holder.setMode(mode)
      return holder.status()
    },
    'local:status': () => local.status(),
    'local:install': (target: string) => local.install(target),
    'local:cancel': () => local.cancel(),
    'local:remove': (target: string) => local.remove(target),
  }
}
