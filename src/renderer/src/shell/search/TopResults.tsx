import { chatName, isSelf, personById } from '../../data/directory'
import { Icon } from '../../components/Icon/Icon'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { formatDate } from '../../lib/format'
import { messageText } from '../../lib/mediaText'
import { Highlight } from '../../screens/Buscar/Highlight'
import { splitMatches } from '../../screens/Buscar/search/text'
import type { TopGroup, TopItem } from './useTopResults'

/** characters of a long message kept before its first matched word, so the match is in view */
const LEAD = 40

/** A long message is cut to start shortly before its first matched word. */
function aroundMatch(text: string, terms: string[]): string {
  let at = 0
  for (const s of splitMatches(text, terms)) {
    if (s.hit) break
    at += s.text.length
  }
  if (at <= LEAD || at >= text.length) return text
  const from = text.lastIndexOf(' ', at - LEAD)
  return `…${text.slice(from < 0 ? at - LEAD : from + 1)}`
}

function MessageRow({ item, terms }: { item: Extract<TopItem, { kind: 'message' }>; terms: string[] }) {
  const m = item.passage.hits.get(item.messageId)!.message
  const who = isSelf(m.senderId) ? 'Você' : (personById.get(m.senderId)?.name ?? 'Alguém')
  return (
    <>
      <PersonOrb personId={m.senderId} size={28} />
      <span className="tsearch__main">
        <span className="tsearch__meta">
          <strong>{who}</strong> em {chatName(m.chatId)} · <time dateTime={m.at}>{formatDate(m.at)}</time>
        </span>
        <span className="tsearch__text">
          <Highlight text={aroundMatch(messageText(m), terms)} terms={terms} />
        </span>
      </span>
    </>
  )
}

function Row({ item, terms }: { item: TopItem; terms: string[] }) {
  if (item.kind === 'message') return <MessageRow item={item} terms={terms} />
  return (
    <>
      <span className="tsearch__icon">{item.kind === 'chat' ? <Icon name="chats" size={18} /> : <Icon name="chevronRight" size={18} />}</span>
      <span className="tsearch__label">{item.label}</span>
    </>
  )
}

interface Props {
  id: string
  query: string
  groups: TopGroup[]
  terms: string[]
  /** the word search for this text has answered: "nothing found" may be said */
  settled: boolean
  /** index in the flat list of rows; -1 = the field itself */
  active: number
  onHover: (i: number) => void
  onPick: (item: TopItem) => void
  onSearch: () => void
  onAsk: () => void
}

/**
 * The light list under the top search: messages, then conversations and places, then the two ways
 * to go on with the same words: every result in Buscar, or an answer in Perguntar.
 */
export function TopResults({ id, query, groups, terms, settled, active, onHover, onPick, onSearch, onAsk }: Props) {
  let n = -1
  const empty = settled && !groups.length
  return (
    <div className="tsearch__panel">
      <div className="tsearch__list" id={id} role="listbox" aria-label="Resultados da busca">
        {empty && <p className="tsearch__empty">Nenhuma mensagem com essas palavras. Perguntar pode achar pelo sentido.</p>}
        {groups.map((g) => (
          <div key={g.label} role="group" aria-label={g.label}>
            <p className="tsearch__group t-label">{g.label}</p>
            {g.items.map((item) => {
              n++
              const i = n
              return (
                <div
                  key={item.key}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={`tsearch__item ${i === active ? 'is-active' : ''}`}
                  onMouseMove={() => i !== active && onHover(i)}
                  // keep the focus in the field: the click is handled on mouse down
                  onMouseDown={(e) => (e.preventDefault(), onPick(item))}
                >
                  <Row item={item} terms={terms} />
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <div className="tsearch__foot">
        <button type="button" className="tsearch__go" onMouseDown={(e) => e.preventDefault()} onClick={onSearch}>
          <Icon name="search" size={16} />
          <span>Ver tudo em Buscar</span>
          <kbd>Enter</kbd>
        </button>
        <button type="button" className="tsearch__go" onMouseDown={(e) => e.preventDefault()} onClick={onAsk}>
          <Icon name="ask" size={16} />
          <span className="tsearch__ask">Perguntar “{query}”</span>
          <kbd>Ctrl Enter</kbd>
        </button>
      </div>
    </div>
  )
}
