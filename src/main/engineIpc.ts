// The IPC channels of the AI engine: keys, mode, connection test, estimates and the local engine's downloads.
import { createGemini } from '../core/ai/gemini.ts'
import { ENGINE_MODES, readEngineMode, type EngineMode } from '../core/ai/mode.ts'
import { checkKey } from '../core/ai/openrouter/client.ts'
import { usageRecorder } from '../core/ai/usage.ts'
import type { Db } from '../core/db/open.ts'
import { correctedRates } from '../shared/estimate.ts'
import { KEY_PROVIDERS, type KeyProvider } from '../shared/engineModes.ts'
import type { Api } from '../shared/api.ts'
import type { EngineHolder } from './engineHolder.ts'
import type { KeyStores } from './engineKey.ts'
import type { LocalService } from './engineLocal.ts'
import { mediaLeftByChat, observations } from './estimateBasis.ts'

export type EngineChannels =
  | 'engine:setKey'
  | 'engine:clearKey'
  | 'engine:test'
  | 'engine:setMode'
  | 'engine:estimateBasis'
  | 'local:status'
  | 'local:install'
  | 'local:cancel'
  | 'local:remove'

type Handlers = { [C in EngineChannels]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> | Promise<ReturnType<Api[C]>> }

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))
const usdFmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const provider = (p: unknown): KeyProvider => {
  if (p !== 'gemini' && p !== 'openrouter') throw new Error('Provedor de chave desconhecido.')
  return p
}

export function engineHandlers(d: { db: Db; holder: EngineHolder; keys: KeyStores; local: LocalService }): Handlers {
  const { holder, keys, local } = d

  /** Gemini: one embedding, a fraction of a cent. OpenRouter: the key endpoint, which costs nothing. */
  async function check(p: KeyProvider): Promise<string> {
    const key = keys[p].get()
    if (!key) throw new Error(`Sem a chave do ${KEY_PROVIDERS[p].name}.`)
    if (p === 'gemini') {
      await createGemini(key, usageRecorder(d.db)).embed(['teste de conexão'], 'query', 'teste')
      return 'Gemini respondeu'
    }
    const { limitLeftUsd } = await checkKey(key)
    return limitLeftUsd === null ? 'OpenRouter aceitou a chave' : `OpenRouter aceitou a chave (US$ ${usdFmt.format(limitLeftUsd)} de limite restante)`
  }

  /** A provider's key alone, or every place the chosen mode uses. */
  async function test(only?: KeyProvider): Promise<{ ok: boolean; message: string }> {
    const parts: string[] = []
    try {
      if (only) parts.push(await check(provider(only)))
      else {
        const s = holder.status()
        const engine = holder.get()
        if (!engine) return { ok: false, message: s.waiting ?? 'O motor não está pronto.' }
        const remote = new Set(s.routes.filter((r) => r.where !== 'local').map((r): KeyProvider => (r.where === 'openrouter' ? 'openrouter' : 'gemini')))
        for (const p of remote) parts.push(await check(p))
        if (s.routes.some((r) => r.where === 'local' && r.work === 'busca')) {
          // starts the local search model when it is not running yet: a few seconds the first time
          await engine.embed(['teste de conexão'], 'query', 'teste')
          parts.push('o motor local respondeu')
        }
      }
      const text = parts.join(' e ')
      return { ok: true, message: `${text[0].toUpperCase()}${text.slice(1)}.` }
    } catch (err) {
      return { ok: false, message: message(err) }
    }
  }

  return {
    'engine:setKey'(p: KeyProvider, key: string) {
      keys[provider(p)].save(key)
      holder.changed()
      return holder.status()
    },
    'engine:clearKey'(p: KeyProvider) {
      keys[provider(p)].clear()
      holder.changed()
      return holder.status()
    },
    'engine:test': test,
    async 'engine:setMode'(mode: EngineMode) {
      if (!ENGINE_MODES.includes(mode)) throw new Error('Modo de motor desconhecido.')
      await holder.setMode(mode)
      return holder.status()
    },
    'engine:estimateBasis'() {
      return { rates: correctedRates(observations(d.db), readEngineMode(d.db)), media: holder.mediaSituation(), mediaLeft: mediaLeftByChat(d.db) }
    },
    'local:status': () => local.status(),
    'local:install': (target: string) => local.install(target),
    'local:cancel': () => local.cancel(),
    'local:remove': (target: string) => local.remove(target),
  }
}
