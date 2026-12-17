// The mixed engine: each kind of work goes to the cloud or to the local model, by a routing table.
import { EngineError, type AiEngine } from './engine.ts'

export type Route = 'nuvem' | 'local'

/** Where each kind of work runs. `perfil` follows the facts it reads, so it is routed on its own. */
export interface Routing {
  resumo: Route
  extracao: Route
  perfil: Route
  resposta: Route
  embed: Route
  /** reading audio, images and videos; follows the extraction when absent */
  midia?: Route
}

export function mixedEngine(engines: Record<Route, AiEngine>, routing: Routing): AiEngine {
  const by = (r: Exclude<keyof Routing, 'midia'>) => engines[routing[r]]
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
    readMedia: (req) => {
      const e = engines[routing.midia ?? routing.extracao]
      if (!e.readMedia) throw new EngineError('Este motor não lê áudios, imagens e vídeos.', 'other')
      return e.readMedia(req)
    },
  }
}
