// The Gemini key: from GEMINI_API_KEY, or saved in Ajustes encrypted with Electron safeStorage.
// The key itself is never logged or sent to the renderer.
import { safeStorage } from 'electron'
import type { Db } from '../core/db/open.ts'
import type { AiEngine } from '../core/ai/engine.ts'
import { createGemini } from '../core/ai/gemini.ts'
import { GEMINI } from '../core/ai/models.ts'
import { usageRecorder } from '../core/ai/usage.ts'
import type { EngineStatus } from '../shared/api.ts'

const SETTING = 'gemini.key.encrypted'

export function createEngineHolder(db: Db) {
  let engine: AiEngine | null = null
  let builtFor: string | null = null
  const record = usageRecorder(db)

  const stored = () => db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(SETTING) as string | undefined
  const key = (): string | null => {
    if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY
    const enc = stored()
    if (!enc || !safeStorage.isEncryptionAvailable()) return null
    try {
      return safeStorage.decryptString(Buffer.from(enc, 'base64'))
    } catch {
      return null
    }
  }

  return {
    get(): AiEngine | null {
      const k = key()
      if (k !== builtFor) {
        engine = k ? createGemini(k, record) : null
        builtFor = k
      }
      return engine
    },
    status(): EngineStatus {
      return {
        configured: !!key(),
        source: process.env.GEMINI_API_KEY ? 'ambiente' : stored() ? 'ajustes' : null,
        canStoreKey: safeStorage.isEncryptionAvailable(),
        models: GEMINI,
      }
    },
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
