// Perguntar: counting is SQL; everything else is retrieval, then one streamed answer
// that must cite retrieved message ids or is shown as "not found".
import type { Db } from '../db/open.ts'
import type { AiEngine } from '../ai/engine.ts'
import { promptLine } from '../indexing/messages.ts'
import { ftsSearch } from './fts.ts'
import { rank } from './search.ts'
import { mergeFilters, parseQuery, type Filters } from './query.ts'

export interface Segment {
  text: string
  cites: number[]
}

export type Answer =
  | { kind: 'resposta'; segments: Segment[] }
  | { kind: 'contagem'; term: string; messageIds: number[] }
  /** nothing written answers it, but these messages are close; never shown as prose */
  | { kind: 'proximas'; messageIds: number[]; reason: 'sem-chave' | 'sem-resposta' | 'erro'; detail?: string }
  | { kind: 'nao-encontrei'; terms: string[] }

export type AskEvent =
  | { type: 'phase'; phase: 'lendo' | 'escrevendo' }
  | { type: 'sources'; messageIds: number[] }
  | { type: 'delta'; text: string }
  | { type: 'done'; answer: Answer }

const REFUSAL = 'SEM_RESPOSTA'
const CONTEXT_CHUNKS = 8

export const SYSTEM = `Você responde perguntas sobre as conversas de WhatsApp da própria pessoa, em português do Brasil.
Regras:
- Use somente as mensagens fornecidas. Não invente nem complete com conhecimento geral.
- Depois de cada frase, cite entre colchetes o id das mensagens que a sustentam, assim: [m123] ou [m123][m456].
- Seja breve e direto: no máximo 4 frases. Trate a pessoa por "você".
- Se as mensagens não respondem à pergunta, responda exatamente ${REFUSAL} e nada mais.`

/** Splits the answer into sentences, keeping only citations of messages it was given. */
export function toSegments(text: string, allowed: Set<number>): Segment[] {
  const parts = text.match(/\n*[^.!?\n]+(?:[.!?]+|\n|$)(?:\s*\[m\d+\])*/g) ?? []
  return parts
    .map((p) => {
      const cites = [...new Set([...p.matchAll(/\[m(\d+)\]/g)].map((m) => +m[1]).filter((id) => allowed.has(id)))]
      return { text: p.replace(/\s*\[m\d+\]/g, ''), cites }
    })
    .filter((s) => s.text.trim())
}

export async function* ask(db: Db, engine: AiEngine | null, question: string, chosen: Filters, today: string): AsyncGenerator<AskEvent> {
  const parsed = parseQuery(question, today)
  yield { type: 'phase', phase: 'lendo' }

  if (parsed.count !== null) {
    const ids = ftsSearch(db, parsed.terms, mergeFilters(parsed.filters, chosen), 100_000, 'and')
    const ordered = db.prepare('SELECT id FROM messages WHERE id IN (SELECT value FROM json_each(?)) ORDER BY at, ord').pluck().all(JSON.stringify(ids)) as number[]
    yield { type: 'done', answer: { kind: 'contagem', term: parsed.count, messageIds: ordered } }
    return
  }

  const r = await rank(db, engine, question, chosen, today)
  const context = [...new Set(r.fused.slice(0, CONTEXT_CHUNKS).flatMap((c) => r.chunks.get(c) ?? []))]
  if (!context.length) {
    yield { type: 'done', answer: { kind: 'nao-encontrei', terms: parsed.terms } }
    return
  }
  const near = r.ftsMessages.slice(0, 6).length ? r.ftsMessages.slice(0, 6) : context.slice(0, 6)
  if (!engine) {
    yield { type: 'done', answer: { kind: 'proximas', messageIds: near, reason: 'sem-chave' } }
    return
  }

  const rows = db
    .prepare(
      `SELECT m.id, m.at, m.body, p.display_name AS sender, c.name AS chat FROM messages m
       JOIN chats c ON c.id = m.chat_id LEFT JOIN participants p ON p.id = m.participant_id
       WHERE m.id IN (SELECT value FROM json_each(?)) ORDER BY m.chat_id, m.at, m.ord`,
    )
    .all(JSON.stringify(context)) as { id: number; at: string; body: string; sender: string | null; chat: string }[]
  const byChat = Map.groupBy(rows, (m) => m.chat)
  const prompt =
    [...byChat].map(([chat, list]) => `Conversa "${chat}":\n${list.map(promptLine).join('\n')}`).join('\n\n') + `\n\nPergunta: ${question}`
  yield { type: 'sources', messageIds: context }

  let text = ''
  let shown = 0
  try {
    for await (const delta of engine.answerStream({ system: SYSTEM, prompt })) {
      text += delta
      // hold the first characters back until it is clear this is not the refusal token
      if (text.trimStart().length < REFUSAL.length && REFUSAL.startsWith(text.trimStart())) continue
      if (text.includes(REFUSAL)) continue
      if (shown === 0) yield { type: 'phase', phase: 'escrevendo' }
      yield { type: 'delta', text: text.slice(shown) }
      shown = text.length
    }
  } catch (err) {
    yield { type: 'done', answer: { kind: 'proximas', messageIds: near, reason: 'erro', detail: err instanceof Error ? err.message : String(err) } }
    return
  }

  const segments = toSegments(text, new Set(context))
  const grounded = !text.includes(REFUSAL) && segments.some((s) => s.cites.length)
  yield { type: 'done', answer: grounded ? { kind: 'resposta', segments } : { kind: 'proximas', messageIds: near, reason: 'sem-resposta' } }
}
