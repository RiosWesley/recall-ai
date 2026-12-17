// Perguntar: counting is SQL; everything else is retrieval (messages and the notes taken from them),
// then one streamed answer that must cite message ids it was given or is shown as "not found".
import type { Db } from '../db/open.ts'
import type { AiEngine } from '../ai/engine.ts'
import { isLocalModel } from '../ai/local/catalog.ts'
import { chatMessagesByIds as chatRows } from '../indexing/messages.ts'
import { windowText } from '../indexing/windows.ts'
import { memorySearch } from './memory.ts'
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
/** a small local model forgets the citation format at the end of a long prompt: said again where it reads last */
const CITE_REMINDER = `Responda em frases curtas e termine cada frase com os ids das mensagens que a sustentam, assim: [m123]. Se nada responde, escreva só ${REFUSAL}.`
const CONTEXT_CHUNKS = 8
// a note is one line, so many fit: a question about how something changed needs the whole history
const NOTES = 32
/** source messages shown per note, for the closest notes and for the others; the rest stay citable through the note's own list */
const NOTE_SOURCES = 6
const CLOSEST = 12
const FAR_SOURCES = 2

export const system = (self: string | null, today: string) => `Você responde perguntas sobre as conversas de WhatsApp da própria pessoa, em português do Brasil. Hoje é ${today}.${self ? ` Quem pergunta é ${self}: trate por "você" e nunca pelo nome.` : ' Trate quem pergunta por "você".'}
Você recebe ANOTAÇÕES (fatos e acontecimentos já tirados das conversas, com a data e as mensagens de origem) e MENSAGENS (trechos das conversas, em blocos por dia com o dia da semana).
Regras:
- Use somente as anotações e as mensagens fornecidas. Não invente nem complete com conhecimento geral.
- Depois de cada frase, cite entre colchetes os ids das mensagens que a sustentam, um por colchete: [m123] ou [m123][m456]. Para o que vier de uma anotação, cite as mensagens de origem dela.
- Diga quando as coisas aconteceram. Para "quando", dê a data: resolva "ontem", "sexta" e "dia 15" com a data e o dia da semana dos blocos.
- As coisas mudam: se há estados diferentes ao longo do tempo (emprego, salário, plano, preço), conte em ordem e deixe claro qual é o mais recente. Não apresente como atual o que uma anotação ou mensagem posterior mudou.
- Se vier CONTATOS, chame quem aparece só pelo número pelo nome indicado ali.
- Valores com unidade (R$ 750 por mês). Nunca repita senhas, chaves ou tokens.
- Seja breve e direto, sem introdução e sem comentar as regras: até 5 frases, ou até 8 quando a pergunta pede uma história (como algo mudou, o que aconteceu), contando do começo ao desfecho sem pular etapas que estejam nas anotações.
- Antes de dizer que algo não aparece, confira todas as anotações: o valor, a data ou o nome pedido costuma estar em uma delas.
- Se nada do que foi fornecido responde à pergunta, responda exatamente ${REFUSAL} e nada mais. Se responde só em parte, responda a parte que dá e diga o que não aparece.`

/** Two rankings taken in turns, each item once. */
function mix<T>(a: T[], b: T[], key: (x: T) => string): T[] {
  const seen = new Set<string>()
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]])
    .flat()
    .filter((x): x is T => x !== undefined && !seen.has(key(x)) && !!seen.add(key(x)))
}

/** Contacts saved only as a number, with the name the conversations give them. */
function nameHints(db: Db): string[] {
  const rows = db.prepare('SELECT DISTINCT v.name, p.name_hint hint FROM profiles p JOIN participant_person v ON v.person_key = p.entity WHERE p.name_hint IS NOT NULL AND v.name != p.name_hint').all() as { name: string; hint: string }[]
  return rows.map((r) => `${r.name} é ${r.hint}`)
}

/** Splits the answer into sentences, keeping only citations of messages it was given. */
export function toSegments(text: string, allowed: Set<number>): Segment[] {
  // a full stop between digits ("R$ 3.500", "16.12") does not end a sentence
  // a small local model sometimes drops the "m": [123] counts as [m123] (ids are checked against `allowed` anyway)
  const parts = text.match(/\n*(?:[^.!?\n]|\.(?=\d))+(?:[.!?]+|\n|$)(?:\s*\[m?\d[^\]]*\])*/g) ?? []
  return parts
    .map((p) => {
      const cites = [...new Set([...p.matchAll(/\[(m?\d[^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/\d+/g)].map((n) => +n[0])).filter((id) => allowed.has(id)))]
      return { text: p.replace(/\s*\[m?\d[^\]]*\]/g, ''), cites }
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
  // a date in the question often names what is asked about ("between the end of 2024 and March 2025",
  // "the week of the 14th"), not when it was written: also look outside it
  const wide = parsed.filters.from || parsed.filters.to ? await rank(db, engine, question, chosen, today, false) : null
  const inDates = await memorySearch(db, engine, question, parsed.terms, r.filters, NOTES)
  const noted = wide ? mix(inDates, await memorySearch(db, engine, question, parsed.terms, wide.filters, NOTES), (n) => `${n.kind}:${n.id}`).slice(0, NOTES) : inDates
  const fromChunks = [
    ...r.fused.slice(0, CONTEXT_CHUNKS).flatMap((c) => r.chunks.get(c) ?? []),
    ...(wide ? wide.fused.slice(0, CONTEXT_CHUNKS / 2).flatMap((c) => wide.chunks.get(c) ?? []) : []),
  ]
  const context = [...new Set([...fromChunks, ...noted.flatMap((n, i) => n.messageIds.slice(0, i < CLOSEST ? NOTE_SOURCES : FAR_SOURCES))])]
  if (!context.length) {
    yield { type: 'done', answer: { kind: 'nao-encontrei', terms: parsed.terms } }
    return
  }
  const near = r.ftsMessages.slice(0, 6).length ? r.ftsMessages.slice(0, 6) : context.slice(0, 6)
  if (!engine) {
    yield { type: 'done', answer: { kind: 'proximas', messageIds: near, reason: 'sem-chave' } }
    return
  }

  const rows = chatRows(db, context)
  const notes = [...noted]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((n) => `- ${n.date}${n.about ? ` (${n.about})` : ''} ${n.text} Origem: ${n.messageIds.map((id) => `m${id}`).join(' ')}`)
  const hints = nameHints(db)
  const prompt =
    (hints.length ? `CONTATOS (quem aparece só pelo número): ${hints.join('; ')}\n\n` : '') +
    (notes.length ? `ANOTAÇÕES:\n${notes.join('\n')}\n\n` : '') +
    `MENSAGENS:\n${[...Map.groupBy(rows, (m) => m.chat)].map(([chat, list]) => `Conversa "${chat}":\n${windowText(list)}`).join('\n\n')}\n\nPergunta: ${question}${isLocalModel(engine.models.answer) ? `\n\n${CITE_REMINDER}` : ''}`
  const citable = new Set([...context, ...noted.flatMap((n) => n.messageIds)])
  const self = (db.prepare('SELECT name FROM people WHERE is_self = 1').pluck().get() as string | undefined) ?? null
  yield { type: 'sources', messageIds: context }

  let text = ''
  let shown = 0
  try {
    for await (const delta of engine.answerStream({ system: system(self, today), prompt })) {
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

  const segments = toSegments(text, citable)
  const grounded = !text.includes(REFUSAL) && segments.some((s) => s.cites.length)
  yield { type: 'done', answer: grounded ? { kind: 'resposta', segments } : { kind: 'proximas', messageIds: near, reason: 'sem-resposta' } }
}
