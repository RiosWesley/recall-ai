import { data, messageById, type SavedQuestion } from '../../fixtures/index.ts'
import { search } from '../Buscar/search/engine'
import { norm, terms } from '../Buscar/search/text'

/** One sentence (or clause) of an answer and the messages that back it. */
export interface Segment {
  text: string
  cites: string[]
}

export interface Suggestion {
  label: string
  href: string
}

interface Base {
  /** saved question id; free text has none */
  id?: string
  question: string
  askedAt?: string
}

export type Answer =
  | (Base & { kind: 'resposta'; segments: Segment[] })
  | (Base & { kind: 'contagem'; term: string; messageIds: string[] })
  /** nothing answers it, but these messages are close: shown as messages, never as prose */
  | (Base & { kind: 'proximas'; messageIds: string[] })
  | (Base & { kind: 'nao-encontrei'; text: string; suggestions: Suggestion[] })

// The fixture answers, split into the clauses each message supports.
const segmentsById: Record<string, [string, string[]][]> = {
  'q-contrato': [
    ['O contrato começou em 1º de fevereiro de 2025 com prazo de 30 meses, então vence em 31 de julho de 2027.', ['jor-02']],
    [' O aluguel atual é R$ 3.296,', ['jor-13']],
    [' reajustado pelo IGP-M em fevereiro.', ['jor-03']],
  ],
  'q-pao': [
    ['500 g de polvilho azedo, 250 ml de leite, 125 ml de óleo, 2 ovos, 200 g de queijo meia cura ralado e sal.', ['fam-12']],
    [' Escalde o polvilho com leite e óleo fervendo, espere amornar antes dos ovos', ['fam-12']],
    [' e asse a 180° por uns 25 minutos.', ['fam-13']],
  ],
  'q-pagali': [
    ['O Diego Sato, em maio de 2024.', ['tur-05']],
    [' Ele mandou seu portfólio para a Renata Okada, que era a gestora da vaga.', ['tur-07']],
  ],
}

const suggestionsById: Record<string, Suggestion[]> = {
  'q-vet': [
    { label: 'Buscar “veterinário”', href: '#/buscar?q=veterin%C3%A1rio' },
    { label: 'Buscar “Bolacha”', href: '#/buscar?q=Bolacha' },
    { label: 'Importar outra conversa', href: '#/importar' },
  ],
}

// Questions asked in this mock beyond the fixture's four. All ids are fixture messages.
const extra: Answer[] = [
  {
    kind: 'resposta',
    id: 'q-natal',
    question: 'Quando é o Natal na casa da minha mãe?',
    askedAt: '2026-12-15T21:40:00',
    segments: [
      { text: 'No dia 24 de dezembro, às 18h, na casa da Helena.', cites: ['fam-41'] },
      { text: ' Ela adiantou o horário por causa da Lívia, que espera o Tomás para janeiro.', cites: ['fam-41', 'fam-36', 'fam-40'] },
      { text: ' Você e o Thiago chegam no dia 22', cites: ['fam-43', 'thi-37'] },
      { text: ' e a Cida leva o tender e o pavê.', cites: ['fam-42'] },
    ],
  },
  {
    kind: 'contagem',
    id: 'q-bolacha',
    question: 'Quantas vezes falamos do Bolacha?',
    askedAt: '2026-12-15T08:10:00',
    term: 'Bolacha',
    messageIds: [],
  },
  {
    kind: 'resposta',
    id: 'q-thiago-come',
    question: 'O que o Thiago não pode comer?',
    askedAt: '2026-12-12T20:42:00',
    segments: [
      { text: 'Camarão.', cites: ['thi-08'] },
      { text: ' Ele é alérgico, e a alergia é séria: anda sempre com antialérgico na mochila.', cites: ['thi-08', 'thi-10'] },
      { text: ' Em 30 de novembro de 2026 ele confirmou que continua sem comer.', cites: ['thi-37', 'thi-38'] },
    ],
  },
]

/** Messages that literally contain the term: counting, not the model. */
export function countMessages(term: string): string[] {
  const r = search(term, {}, 'data')
  return r.passages
    .flatMap((p) => [...p.hits.values()])
    .filter((h) => h.via === 'palavras')
    .map((h) => h.message.id)
    .sort((a, b) => messageById.get(a)!.at.localeCompare(messageById.get(b)!.at))
}

function fromFixture(q: SavedQuestion): Answer {
  const base = { id: q.id, question: q.question, askedAt: q.askedAt }
  if (!q.found) return { ...base, kind: 'nao-encontrei', text: q.answer, suggestions: suggestionsById[q.id] ?? [] }
  const segments = (segmentsById[q.id] ?? [[q.answer, q.citedMessageIds]]).map(([text, cites]) => ({ text, cites }))
  return { ...base, kind: 'resposta', segments }
}

const withCounts = (a: Answer): Answer => (a.kind === 'contagem' ? { ...a, messageIds: countMessages(a.term) } : a)

/** Every question asked so far, newest first. */
export const history: Answer[] = [...data.questions.map(fromFixture), ...extra]
  .map(withCounts)
  .sort((a, b) => (b.askedAt ?? '').localeCompare(a.askedAt ?? ''))

const COUNTING = /^quantas vezes\b.*?\b(?:de|do|da|dos|das|sobre)\s+([^?]+?)\s*\??$/i

/** A question id or free text, resolved to what the mock can honestly show. */
export function resolve(p: string): Answer {
  const saved = history.find((a) => a.id === p) ?? history.find((a) => norm(a.question) === norm(p.trim()))
  if (saved) return saved
  const question = p.trim()
  const counting = question.match(COUNTING)
  if (counting) return withCounts({ kind: 'contagem', question, term: counting[1], messageIds: [] })
  const r = search(question, {})
  const ids = r.passages.slice(0, 4).flatMap((x) => [...x.hits.keys()])
  if (ids.length) return { kind: 'proximas', question, messageIds: ids.slice(0, 6) }
  const q = terms(question).join(' ')
  return {
    kind: 'nao-encontrei',
    question,
    text: 'Não encontrei nada sobre isso nas suas conversas, nem com outras palavras.',
    suggestions: [
      ...(q ? [{ label: `Buscar “${q}”`, href: `#/buscar?q=${encodeURIComponent(q)}` }] : []),
      { label: 'Importar outra conversa', href: '#/importar' },
    ],
  }
}

/** Source ids in order of first citation; their index + 1 is the citation number. */
export function sourcesOf(a: Answer): string[] {
  if (a.kind === 'resposta') return [...new Set(a.segments.flatMap((s) => s.cites))]
  if (a.kind === 'contagem' || a.kind === 'proximas') return a.messageIds
  return []
}

export const plainText = (a: Answer): string =>
  a.kind === 'resposta' ? a.segments.map((s) => s.text).join('') : a.kind === 'nao-encontrei' ? a.text : ''

// Dev check: split answers rejoin to the fixture text and cite only real messages.
if (import.meta.env.DEV) {
  for (const q of data.questions) {
    const a = history.find((x) => x.id === q.id)!
    if (q.found) console.assert(plainText(a) === q.answer, `answer split drifted: ${q.id}`)
    console.assert(sourcesOf(a).every((id) => q.citedMessageIds.includes(id)), `unknown citation in ${q.id}`)
  }
  for (const a of history) console.assert(sourcesOf(a).every((id) => messageById.has(id)), `missing message in ${a.id}`)
}
