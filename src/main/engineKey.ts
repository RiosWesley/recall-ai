// API keys of the engine providers (Gemini, OpenRouter): from the provider's environment variable, or
// saved in Ajustes encrypted with Electron safeStorage. A key is never logged or sent to the renderer.
import { safeStorage } from 'electron'
import type { Db } from '../core/db/open.ts'
import { KEY_PROVIDERS, type KeyProvider } from '../shared/engineModes.ts'

/** The settings row of each provider; Gemini's keeps the name it had before there were two. */
const SETTING: Record<KeyProvider, string> = { gemini: 'gemini.key.encrypted', openrouter: 'openrouter.key.encrypted' }

export function keyStore(db: Db, provider: KeyProvider) {
  const env = KEY_PROVIDERS[provider].env
  const name = KEY_PROVIDERS[provider].name
  const stored = () => db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(SETTING[provider]) as string | undefined
  return {
    get(): string | null {
      if (process.env[env]) return process.env[env]!
      const enc = stored()
      if (!enc || !safeStorage.isEncryptionAvailable()) return null
      try {
        return safeStorage.decryptString(Buffer.from(enc, 'base64'))
      } catch {
        return null
      }
    },
    source: (): 'ambiente' | 'ajustes' | null => (process.env[env] ? 'ambiente' : stored() ? 'ajustes' : null),
    canStore: () => safeStorage.isEncryptionAvailable(),
    save(value: string) {
      const k = value.trim()
      if (!k) throw new Error(`Cole a chave do ${name}.`)
      if (!safeStorage.isEncryptionAvailable()) throw new Error(`Este computador não oferece armazenamento seguro; use a variável ${env}.`)
      const enc = safeStorage.encryptString(k).toString('base64')
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(SETTING[provider], enc)
    },
    clear() {
      db.prepare('DELETE FROM settings WHERE key = ?').run(SETTING[provider])
    },
  }
}

export type KeyStore = ReturnType<typeof keyStore>
export type KeyStores = Record<KeyProvider, KeyStore>

export const keyStores = (db: Db): KeyStores => ({ gemini: keyStore(db, 'gemini'), openrouter: keyStore(db, 'openrouter') })
