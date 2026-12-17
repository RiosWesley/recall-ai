// Which engine the app uses: economical (OpenRouter), all in the cloud, mixed, or all on this computer.
// The choice is a setting in the database; the defaults below were chosen by measurement
// (docs/motor-local.md, docs/motor-openrouter.md).
import type { Db } from '../db/open.ts'
import type { AiEngine } from './engine.ts'
import { createGemini } from './gemini.ts'
import { createLocalEngine, type LocalChoice } from './local/engine.ts'
import type { LocalHost } from './local/host.ts'
import { mixedEngine, type Routing } from './mixed.ts'
import { createOpenRouterEngine, type OpenRouterOptions } from './openrouter/engine.ts'
import type { Recorder } from './usage.ts'

import { DEFAULT_MODE, ENGINE_MODES, type EngineMode } from './modeIds.ts'

export { DEFAULT_MODE, ENGINE_MODES, type EngineMode }

const SETTING = 'engine.mode'

const stored = (db: Db) => db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(SETTING) as string | undefined

export function readEngineMode(db: Db): EngineMode {
  const v = stored(db)
  return (ENGINE_MODES as readonly string[]).includes(v ?? '') ? (v as EngineMode) : DEFAULT_MODE
}

export function saveEngineMode(db: Db, mode: EngineMode) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(SETTING, mode)
}

/**
 * Run at every start. Before the economical mode existed, a data folder without a saved mode ran in
 * the cloud: such a folder (it has chats or a Gemini key) is pinned to 'nuvem' so an update never
 * switches it. An empty one is pinned to the default, so its later chats never read as an old folder.
 */
export function settleEngineMode(db: Db, hasGeminiKey: boolean) {
  if (stored(db) !== undefined) return
  const used = hasGeminiKey || (db.prepare('SELECT EXISTS (SELECT 1 FROM chats)').pluck().get() as number) === 1
  saveEngineMode(db, used ? 'nuvem' : DEFAULT_MODE)
}

/** The local models of the 'local' mode. */
export const LOCAL_MODELS: LocalChoice = { answer: 'gemma-4-e4b', extract: 'gemma-4-e4b-thinking', enrich: 'gemma-4-e4b-thinking', embed: 'embeddinggemma-300m', media: 'gemma-4-e4b-media' }

/** The 'misto' mode: what runs where, and the local models it uses. */
export const MIXED: { routing: Routing; local: LocalChoice } = {
  routing: { resumo: 'nuvem', extracao: 'nuvem', perfil: 'nuvem', resposta: 'nuvem', embed: 'local', midia: 'nuvem' },
  local: LOCAL_MODELS,
}

/**
 * The 'economico' mode: text work on OpenRouter with the measured settings (thinking 'low' for
 * everything, the default provider order), the search model here as in 'misto'.
 */
export const ECONOMICO: { openrouter: OpenRouterOptions; embed: string; media: string } = {
  openrouter: { reasoning: 'low', answerReasoning: 'low' },
  embed: LOCAL_MODELS.embed,
  media: LOCAL_MODELS.media!,
}

/** Who reads audio, photos and videos in the economical mode. */
export type EconomicoMedia = 'local' | 'gemini' | 'espera'

/**
 * The local reader when it is installed; else Gemini (Flex) when there is a Gemini key; else the
 * local reader anyway, which then makes media jobs wait for its download (the same wait as 'local').
 */
export function economicoMedia(readerInstalled: boolean, hasGeminiKey: boolean): EconomicoMedia {
  if (readerInstalled) return 'local'
  return hasGeminiKey ? 'gemini' : 'espera'
}

export interface EngineDeps {
  geminiKey: string | null
  openrouterKey?: string | null
  /** the local media reader (model and projector) is on this computer; only 'economico' asks */
  mediaReader?: boolean
  record?: Recorder
  /** created on first use: the local servers start only when a local call happens */
  host: () => LocalHost
}

/** The engine for a mode, or null when it cannot work yet (the key the mode needs is missing). */
export function createEngine(mode: EngineMode, deps: EngineDeps): AiEngine | null {
  if (mode === 'local') return createLocalEngine(deps.host(), LOCAL_MODELS, deps.record)
  if (mode === 'economico') return economico(deps)
  if (!deps.geminiKey) return null
  if (mode === 'nuvem') return createGemini(deps.geminiKey, deps.record)
  // background cloud calls go to the Flex tier: half the price, and nobody is waiting for them
  const cloud = createGemini(deps.geminiKey, deps.record, undefined, { tier: 'flex' })
  const answers = createGemini(deps.geminiKey, deps.record)
  const local = createLocalEngine(deps.host(), MIXED.local, deps.record)
  return mixedEngine({ nuvem: withAnswers(cloud, answers), local }, MIXED.routing)
}

function economico(deps: EngineDeps): AiEngine | null {
  if (!deps.openrouterKey) return null
  const media = economicoMedia(!!deps.mediaReader, !!deps.geminiKey)
  // only the search model of this engine is used; its media reader too unless Gemini reads media
  const local = createLocalEngine(deps.host(), { ...LOCAL_MODELS, embed: ECONOMICO.embed, media: ECONOMICO.media }, deps.record)
  const embedder: AiEngine =
    media === 'gemini' ? { ...local, readMedia: createGemini(deps.geminiKey!, deps.record, undefined, { tier: 'flex' }).readMedia } : local
  return createOpenRouterEngine(deps.openrouterKey, embedder, deps.record, ECONOMICO.openrouter)
}

/** Flex for background work, standard for answers someone is waiting to read. */
function withAnswers(background: AiEngine, interactive: AiEngine): AiEngine {
  return { ...background, embed: interactive.embed, answerStream: interactive.answerStream }
}
