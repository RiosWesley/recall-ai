// Deterministic stand-in for Gemini, used only by tests and the eval when no key is set.
// Its embeddings are hashed word features: they measure word overlap, not meaning,
// so numbers produced with it say nothing about real semantic retrieval.
import { createHash } from 'node:crypto'
import type { AiEngine } from '../src/core/ai/engine.ts'
import { norm } from '../src/core/text.ts'

const DIMS = 256

function hashed(text: string): Float32Array {
  const v = new Float32Array(DIMS)
  for (const w of norm(text).match(/[\p{L}\p{N}]{3,}/gu) ?? []) {
    // whole word plus a 5-letter stem, so "joelho"/"joelhos" share a feature
    for (const f of [w, `~${w.slice(0, 5)}`]) {
      const h = createHash('md5').update(f).digest()
      v[h.readUInt16LE(0) % DIMS] += h[2] & 1 ? 1 : -1
    }
  }
  const n = Math.hypot(...v) || 1
  return v.map((x) => x / n)
}

export interface FakeEngine extends AiEngine {
  calls: { embed: number; structured: number; answer: number }
}

export function createFakeEngine(opts: { failEmbedOnCall?: number } = {}): FakeEngine {
  const calls = { embed: 0, structured: 0, answer: 0 }
  // message ids as prompts carry them: "[m12]" lines, or "(ids [1,2])" when partial summaries are merged
  const idsIn = (s: string) => [...s.matchAll(/\[m(\d+)\]/g), ...[...s.matchAll(/ids \[([\d,]*)\]/g)].flatMap((m) => [...m[1].matchAll(/(\d+)/g)])].map((m) => +m[1])
  return {
    calls,
    models: { answer: 'fake-answer', extract: 'fake-extract', enrich: 'fake-enrich', embed: 'fake-embed', embedDims: DIMS },
    async embed(texts) {
      calls.embed++
      if (calls.embed === opts.failEmbedOnCall) throw new Error('fake network failure')
      return texts.map(hashed)
    },
    async generateStructured({ prompt }) {
      calls.structured++
      const ids = idsIn(prompt)
      return prompt.includes('Participantes:')
        ? { facts: [], events: [] }
        : { summary: `Resumo de teste com ${ids.length} mensagens.`, message_ids: ids.slice(0, 3) }
    },
    async *answerStream({ prompt }) {
      calls.answer++
      const [first] = idsIn(prompt)
      yield first ? `Resposta de teste [m${first}].` : 'SEM_RESPOSTA'
    },
  }
}
