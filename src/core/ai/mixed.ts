// The mixed engine: each kind of work goes to the cloud or to the local model, by a routing table.
import type { AiEngine } from './engine.ts'

export type Route = 'nuvem' | 'local'

/** Where each kind of work runs. `perfil` follows the facts it reads, so it is routed on its own. */
export interface Routing {
  resumo: Route
  extracao: Route
  perfil: Route
  resposta: Route
  embed: Route
}

export function mixedEngine(engines: Record<Route, AiEngine>, routing: Routing): AiEngine {
  const by = (r: keyof Routing) => engines[routing[r]]
  return {
    models: {
      answer: by('resposta').models.answer,
      extract: by('extracao').models.extract,
      enrich: by('resumo').models.enrich,
      // vectors of one model only: the query and the stored vectors must come from the same one
      embed: by('embed').models.embed,
      embedDims: by('embed').models.embedDims,
    },
    embed: (texts, kind, purpose) => by('embed').embed(texts, kind, purpose),
    generateStructured: (req) => by(req.purpose).generateStructured(req),
    parallel: (purpose) => by(purpose).parallel?.(purpose) ?? 4,
    answerStream: (req) => by('resposta').answerStream(req),
  }
}
