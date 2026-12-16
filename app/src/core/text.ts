// Text helpers shared by import, search and the renderer highlighter.

/** Lowercase, accents removed. Matches FTS5 `remove_diacritics 2` closely enough for highlighting. */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Words that carry no meaning on their own in a pt-BR query. */
const STOP = new Set(
  (
    'a o as os de da do das dos e em no na nos nas um uma uns umas que se por pra para pro com sem ' +
    'aquela aquele aquilo essa esse isso esta este isto ela ele elas eles eu voce vc me te meu minha ' +
    'meus minhas seu sua nosso nossa ao aos qual quais quando quem como onde porque foi era ser tem ' +
    'mais muito ja sobre vezes quantas quantos falamos falou falei falaram mensagem mensagens ' +
    'disse falar fala o que oque the of and to in is'
  ).split(' '),
)

/** Normalised, meaningful terms of a query. */
export function terms(query: string): string[] {
  const words = norm(query).match(/[\p{L}\p{N}]+/gu) ?? []
  return [...new Set(words.filter((w) => w.length > 1 && !STOP.has(w)))]
}

/** Short terms only match whole words ("dor" must not find "dormir"); longer ones match by prefix. */
export const wordMatches = (word: string, term: string) => (term.length < 4 ? word === term : word.startsWith(term))
