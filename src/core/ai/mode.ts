// Which engine the app uses: all in the cloud, mixed, or all on this computer. The choice is a
// setting in the database; the defaults below were chosen by measurement (docs/motor-local.md).
import type { Db } from '../db/open.ts'
import type { AiEngine } from './engine.ts'
import { createGemini } from './gemini.ts'
import { createLocalEngine, type LocalChoice } from './local/engine.ts'
import type { LocalHost } from './local/host.ts'
import { mixedEngine, type Routing } from './mixed.ts'
import type { Recorder } from './usage.ts'

export const ENGINE_MODES = ['nuvem', 'misto', 'local'] as const
export type EngineMode = (typeof ENGINE_MODES)[number]

const SETTING = 'engine.mode'

export function readEngineMode(db: Db): EngineMode {
  const v = db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(SETTING) as string | undefined
  return (ENGINE_MODES as readonly string[]).includes(v ?? '') ? (v as EngineMode) : 'nuvem'
}

export function saveEngineMode(db: Db, mode: EngineMode) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(SETTING, mode)
}

/** The local models of the 'local' mode. */
export const LOCAL_MODELS: LocalChoice = { answer: 'gemma-4-e4b', extract: 'gemma-4-e4b-thinking', enrich: 'gemma-4-e4b-thinking', embed: 'embeddinggemma-300m', media: 'gemma-4-e4b-media' }

/** The 'misto' mode: what runs where, and the local models it uses. */
export const MIXED: { routing: Routing; local: LocalChoice } = {
  routing: { resumo: 'nuvem', extracao: 'nuvem', perfil: 'nuvem', resposta: 'nuvem', embed: 'local', midia: 'nuvem' },
  local: LOCAL_MODELS,
}

export interface EngineDeps {
  geminiKey: string | null
  record?: Recorder
  /** created on first use: the local servers start only when a local call happens */
  host: () => LocalHost
}

/** The engine for a mode, or null when it cannot work yet (no Gemini key for a mode that needs it). */
export function createEngine(mode: EngineMode, deps: EngineDeps): AiEngine | null {
  if (mode === 'local') return createLocalEngine(deps.host(), LOCAL_MODELS, deps.record)
  if (!deps.geminiKey) return null
  if (mode === 'nuvem') return createGemini(deps.geminiKey, deps.record)
  // background cloud calls go to the Flex tier: half the price, and nobody is waiting for them
  const cloud = createGemini(deps.geminiKey, deps.record, undefined, { tier: 'flex' })
  const answers = createGemini(deps.geminiKey, deps.record)
  const local = createLocalEngine(deps.host(), MIXED.local, deps.record)
  return mixedEngine({ nuvem: withAnswers(cloud, answers), local }, MIXED.routing)
}

/** Flex for background work, standard for answers someone is waiting to read. */
function withAnswers(background: AiEngine, interactive: AiEngine): AiEngine {
  return { ...background, embed: interactive.embed, answerStream: interactive.answerStream }
}
