import { useEffect, useMemo, useState } from 'react'
import { chats } from '../../data/directory'
import { recall } from '../../data/bridge'
import { destinations } from '../../router/routes'
import { conversaPath, toResult, type Passage } from '../../screens/Buscar/search/engine'

/** One row of the dropdown, in the order the arrow keys walk them. */
export type TopItem =
  | { key: string; kind: 'message'; path: string; passage: Passage; messageId: string }
  | { key: string; kind: 'chat'; path: string; chatId: string; label: string }
  | { key: string; kind: 'place'; path: string; label: string }

export interface TopGroup {
  label: string
  items: TopItem[]
}

/** word results show at once; meaning waits for a pause, since with a key it embeds the text */
const WORDS_MS = 60
const MEANING_MS = 500
const WORD_ROWS = 5
const MEANING_ROWS = 3

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const messageItems = (passages: Passage[], via: 'palavras' | 'significado'): TopItem[] =>
  passages.flatMap((p) => {
    const hit = [...p.hits.values()].find((h) => h.via === via)
    return hit ? [{ key: `m${hit.message.id}`, kind: 'message' as const, path: conversaPath(p.chatId, hit.message.id), passage: p, messageId: hit.message.id }] : []
  })

/**
 * What the top search shows while you type: messages by their words first (instant, free), then
 * the ones only meaning finds when they arrive, then conversations and places named like the text.
 */
export function useTopResults(q: string) {
  const query = q.trim()
  const [words, setWords] = useState<{ query: string; passages: Passage[]; terms: string[] } | null>(null)
  const [meaning, setMeaning] = useState<{ query: string; passages: Passage[] } | null>(null)

  useEffect(() => {
    if (!query) return
    let live = true
    const ask = (words: boolean) => recall.invoke('search', { query, filters: {}, order: 'relevancia', words, limit: 12 }).then(toResult)
    const w = setTimeout(() => void ask(true).then((r) => live && setWords({ query, passages: r.passages, terms: r.terms }), () => {}), WORDS_MS)
    // a question-sized text is worth a meaning search; one or two letters are not
    const m = query.length >= 3 ? setTimeout(() => void ask(false).then((r) => live && setMeaning({ query, passages: r.passages }), () => {}), MEANING_MS) : 0
    return () => {
      live = false
      clearTimeout(w)
      clearTimeout(m)
    }
  }, [query])

  const groups = useMemo<TopGroup[]>(() => {
    if (!query) return []
    const nq = norm(query)
    // the last answer stays until the next one lands, so the list does not blink while typing
    const byWords = words ? messageItems(words.passages, 'palavras').slice(0, WORD_ROWS) : []
    const shown = new Set(byWords.map((i) => i.key))
    const byMeaning =
      meaning?.query === query ? messageItems(meaning.passages, 'significado').filter((i) => !shown.has(i.key)).slice(0, MEANING_ROWS) : []
    const named = chats
      .filter((c) => norm(c.name).includes(nq))
      .slice(0, 3)
      .map((c): TopItem => ({ key: `c${c.id}`, kind: 'chat', path: `/conversas/${c.id}`, chatId: c.id, label: c.name }))
    const places = destinations
      .filter((d) => norm(d.label).includes(nq))
      .map((d): TopItem => ({ key: `d${d.path}`, kind: 'place', path: `/${d.path}`, label: d.label }))
    return [
      { label: 'Mensagens', items: byWords },
      { label: 'Pelo sentido', items: byMeaning },
      { label: 'Conversas', items: named },
      { label: 'Ir para', items: places },
    ].filter((g) => g.items.length)
  }, [query, words, meaning])

  return {
    groups,
    terms: words?.terms ?? [],
    /** the word search for this exact text has answered */
    settled: words?.query === query,
  }
}
