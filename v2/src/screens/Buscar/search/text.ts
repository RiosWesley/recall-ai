// Text helpers shared by the search engine and the highlighter.

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Words that carry no meaning on their own in a pt-BR query. */
const STOP = new Set(
  (
    'a o as os de da do das dos e em no na nos nas um uma uns umas que se por pra para pro com sem ' +
    'aquela aquele aquilo essa esse isso esta este isto ela ele elas eles eu voce vc me te meu minha ' +
    'meus minhas seu sua nosso nossa ao aos qual quais quando quem como onde porque foi era ser tem ' +
    'mais muito ja sobre vezes quantas quantos falamos falou falei falaram mensagem mensagens'
  ).split(' '),
)

/** Normalised, meaningful terms of a query. */
export function terms(query: string): string[] {
  const words = norm(query).match(/[\p{L}\p{N}]+/gu) ?? []
  return [...new Set(words.filter((w) => w.length > 1 && !STOP.has(w)))]
}

/**
 * A message word matches a term by prefix (camarão ~ camarões). No stemming: it made
 * "pressão" find "pressa" and "contrato" find "contraste"; related forms are the meaning pass's job.
 */
export function wordMatches(word: string, term: string): boolean {
  // short terms only match whole words ("dor" must not find "dormir")
  if (term.length < 4) return word === term
  return word.startsWith(term)
}

export interface Span {
  text: string
  hit: boolean
}

/** Splits text into plain and matched spans by comparing normalised words to the terms. */
export function splitMatches(text: string, qTerms: string[]): Span[] {
  if (!qTerms.length) return [{ text, hit: false }]
  const spans: Span[] = []
  let last = 0
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const w = norm(m[0])
    if (!qTerms.some((t) => wordMatches(w, t))) continue
    const at = m.index ?? 0
    if (at > last) spans.push({ text: text.slice(last, at), hit: false })
    spans.push({ text: m[0], hit: true })
    last = at + m[0].length
  }
  if (last < text.length) spans.push({ text: text.slice(last), hit: false })
  return spans
}
