// The Gemini key: from GEMINI_API_KEY, or saved in Ajustes encrypted with Electron safeStorage.
// The key itself is never logged or sent to the renderer.
import { safeStorage } from 'electron'
import type { Db } from '../core/db/open.ts'

const SETTING = 'gemini.key.encrypted'

export function keyStore(db: Db) {
  const stored = () => db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(SETTING) as string | undefined
  return {
    get(): string | null {
      if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY
      const enc = stored()
      if (!enc || !safeStorage.isEncryptionAvailable()) return null
      try {
        return safeStorage.decryptString(Buffer.from(enc, 'base64'))
      } catch {
        return null
      }
    },
    source: (): 'ambiente' | 'ajustes' | null => (process.env.GEMINI_API_KEY ? 'ambiente' : stored() ? 'ajustes' : null),
    canStore: () => safeStorage.isEncryptionAvailable(),
    save(value: string) {
      const k = value.trim()
      if (!k) throw new Error('Cole a chave do Gemini.')
      if (!safeStorage.isEncryptionAvailable()) throw new Error('Este computador não oferece armazenamento seguro; use a variável GEMINI_API_KEY.')
      const enc = safeStorage.encryptString(k).toString('base64')
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(SETTING, enc)
    },
    clear() {
      db.prepare('DELETE FROM settings WHERE key = ?').run(SETTING)
    },
  }
}

export type KeyStore = ReturnType<typeof keyStore>
