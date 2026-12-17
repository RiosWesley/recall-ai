// What each engine mode runs where, and what it still needs before it can run. Pure: the holder
// feeds it what is installed, so the rules are tested without a GPU or a key.
import { GEMINI, GEMINI_MEDIA } from '../core/ai/models.ts'
import { LOCAL_MODELS, MIXED, type EngineMode } from '../core/ai/mode.ts'
import { modelById, storedModelId } from '../core/ai/local/catalog.ts'
import type { EngineStatus, EngineWork, UiEngineRoute } from '../shared/api.ts'

/** What is on this computer, as far as the modes care. */
export interface Installed {
  hasKey: boolean
  runtime: boolean
  /** catalog ids of the models whose file is complete */
  models: Set<string>
}

const localId = (id: string) => storedModelId(modelById(id)!)
const localLabel = (id: string) => modelById(id)!.label

/** The local models a mode loads for text work: every one for 'local', the embedding model for 'misto'. */
export function localModelsFor(mode: EngineMode): string[] {
  if (mode === 'local') return [...new Set([LOCAL_MODELS.answer, LOCAL_MODELS.extract, LOCAL_MODELS.enrich, LOCAL_MODELS.embed])]
  if (mode === 'misto') return MIXED.routing.embed === 'local' ? [MIXED.local.embed] : []
  return []
}

/** The local model that reads media in a mode, if media runs on this computer (optional: text works without it). */
export function localMediaFor(mode: EngineMode): string | null {
  if (mode === 'local') return LOCAL_MODELS.media ?? null
  if (mode === 'misto') return (MIXED.routing.midia ?? MIXED.routing.extracao) === 'local' ? (MIXED.local.media ?? null) : null
  return null
}

/** The first thing a mode still needs, or null when it can run. */
export function missingFor(mode: EngineMode, have: Installed): EngineStatus['missing'] {
  if (mode !== 'local' && !have.hasKey) return 'chave'
  const models = localModelsFor(mode)
  if (models.length && !have.runtime) return 'motor-local'
  if (models.some((id) => !sameFileInstalled(id, have.models))) return 'modelo'
  return null
}

/** Variants of one model share a file (thinking on or off): either id counts as installed. */
function sameFileInstalled(id: string, installed: Set<string>) {
  const file = modelById(id)?.file
  return [...installed].some((other) => modelById(other)?.file === file)
}

/** The sentence a waiting job shows. */
export function waitingText(missing: EngineStatus['missing']): string | null {
  if (missing === 'chave') return 'Esperando a chave do Gemini (Ajustes > Motor de IA).'
  if (missing === 'motor-local') return 'Esperando o motor local ser instalado (Ajustes > Motor de IA).'
  if (missing === 'modelo') return 'Esperando o download do modelo local (Ajustes > Motor de IA).'
  return null
}

const cloud = (work: EngineWork, model: string, flex = false): UiEngineRoute => ({ work, where: 'nuvem', model, label: model, flex })
const local = (work: EngineWork, id: string): UiEngineRoute => ({ work, where: 'local', model: localId(id), label: localLabel(id), flex: false })

/** Where each kind of work runs in a mode, with the models measured for it (docs/motor-local.md). */
export function routesFor(mode: EngineMode): UiEngineRoute[] {
  if (mode === 'local') {
    const m = LOCAL_MODELS
    return [local('resposta', m.answer), local('extracao', m.extract), local('resumo', m.enrich), local('perfil', m.extract), local('busca', m.embed), ...(m.media ? [local('midia', m.media)] : [])]
  }
  if (mode === 'nuvem') {
    const g = GEMINI
    return [cloud('resposta', g.answer), cloud('extracao', g.extract), cloud('resumo', g.enrich), cloud('perfil', g.extract), cloud('busca', g.embed), cloud('midia', GEMINI_MEDIA)]
  }
  // misto: background work in the cloud on Flex, answers on the standard tier, each by the routing table
  const r = MIXED.routing
  const g = GEMINI
  const m = MIXED.local
  const pick = (work: EngineWork, route: 'nuvem' | 'local', cloudModel: string, localModel: string, flex: boolean) =>
    route === 'nuvem' ? cloud(work, cloudModel, flex) : local(work, localModel)
  return [
    pick('resposta', r.resposta, g.answer, m.answer, false),
    pick('extracao', r.extracao, g.extract, m.extract, true),
    pick('resumo', r.resumo, g.enrich, m.enrich, true),
    pick('perfil', r.perfil, g.extract, m.extract, true),
    pick('busca', r.embed, g.embed, m.embed, false),
    ...(m.media || (r.midia ?? r.extracao) === 'nuvem' ? [pick('midia', r.midia ?? r.extracao, GEMINI_MEDIA, m.media ?? m.extract, true)] : []),
  ]
}

/** The models of a mode in the shape the engine reports them, for when the engine cannot be built yet. */
export function modelsFor(mode: EngineMode): EngineStatus['models'] {
  const by = (w: EngineWork) => routesFor(mode).find((r) => r.work === w)!.model
  const embedLocal = routesFor(mode).find((r) => r.work === 'busca')!.where === 'local'
  return { answer: by('resposta'), extract: by('extracao'), enrich: by('resumo'), embed: by('busca'), embedDims: embedLocal ? (modelById(LOCAL_MODELS.embed)!.dims ?? 768) : GEMINI.embedDims }
}
