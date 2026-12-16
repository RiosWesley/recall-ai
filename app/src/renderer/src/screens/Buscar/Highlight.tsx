import { splitMatches } from './search/text'
import './Highlight.css'

/** Message text with the words that matched the query marked. */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {splitMatches(text, terms).map((s, i) => (s.hit ? <mark key={i} className="hl">{s.text}</mark> : s.text))}
    </>
  )
}
