import { useCallback, useMemo, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { messageById } from '../../../fixtures/index.ts'
import { plural } from '../../../lib/format'
import { eventsByMessage, factsByMessage, monthOf, monthRange, type ChatInfo } from '../model/chats'
import { formatShortMonth } from '../model/format'
import { useTimeScrub } from './useTimeScrub'
import './TimeNavigator.css'

interface Props {
  info: ChatInfo
  scrollerRef: RefObject<HTMLDivElement | null>
  matchIds: string[]
  layoutVersion: number
  /** keyboard month jumps select the month's first message */
  onJumpTo: (messageId: string) => void
}

const daysIn = (key: string) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0).getDate()

/**
 * The whole chat as time: one row per month, bar length = messages that month,
 * dots where facts (filled) and timeline moments (ring) were extracted, accent
 * where search hits are. Hover names the dots, so there is no legend.
 * Drag to scrub 1:1, release to coast, click to glide.
 */
export function TimeNavigator({ info, scrollerRef, matchIds, layoutVersion, onJumpTo }: Props) {
  const months = useMemo(() => monthRange(monthOf(info.first), monthOf(info.last)), [info])
  const n = months.length
  const posOf = useCallback(
    (iso: string) => {
      const i = months.indexOf(monthOf(iso))
      return (i + (Number(iso.slice(8, 10)) - 1) / daysIn(monthOf(iso))) / n
    },
    [months, n],
  )
  const { track, head, p, hover, dragging, handlers } = useTimeScrub(scrollerRef, posOf, layoutVersion)

  const rows = useMemo(() => {
    const max = Math.max(...info.months.values())
    const matches = new Set(matchIds.map((id) => monthOf(messageById.get(id)!.at)))
    return months.map((key, i) => {
      const inMonth = info.messages.filter((m) => monthOf(m.at) === key)
      const facts = new Set(inMonth.flatMap((m) => factsByMessage.get(m.id) ?? [])).size
      const events = new Set(inMonth.flatMap((m) => eventsByMessage.get(m.id) ?? [])).size
      return {
        key,
        year: i === 0 || key.endsWith('-01') ? key.slice(0, 4) : '',
        count: inMonth.length,
        width: inMonth.length ? Math.sqrt(inMonth.length / max) : 0,
        facts,
        events,
        detail: [
          inMonth.length ? plural(inMonth.length, 'mensagem', 'mensagens') : 'sem mensagens',
          facts && plural(facts, 'fato', 'fatos'),
          events && plural(events, 'momento', 'momentos'),
        ]
          .filter(Boolean)
          .join(', '),
        match: matches.has(key),
        firstId: inMonth[0]?.id,
      }
    })
  }, [info, months, matchIds])

  const index = Math.min(n - 1, Math.floor(p * n))
  const current = rows[index]
  const hoverRow = hover === null ? undefined : rows[Math.min(n - 1, Math.floor(hover * n))]

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const filled = rows.filter((r) => r.count)
    const at = rows.indexOf(current)
    let target: (typeof rows)[number] | undefined
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') target = filled.find((r) => rows.indexOf(r) > at)
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') target = filled.findLast((r) => rows.indexOf(r) < at)
    else if (e.key === 'PageDown') target = filled.find((r) => rows.indexOf(r) >= at + 12) ?? filled.at(-1)
    else if (e.key === 'PageUp') target = filled.findLast((r) => rows.indexOf(r) <= at - 12) ?? filled[0]
    else if (e.key === 'Home') target = filled[0]
    else if (e.key === 'End') target = filled.at(-1)
    else return
    e.preventDefault()
    if (target?.firstId) onJumpTo(target.firstId)
  }

  return (
    <nav className="tnav" aria-label="Linha do tempo desta conversa">
      <div
        className={`tnav__track ${dragging ? 'is-dragging' : ''}`}
        ref={track}
        role="slider"
        tabIndex={0}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={index}
        aria-valuetext={`${formatShortMonth(current.key)}, ${current.detail}`}
        aria-label="Ir para um mês"
        onKeyDown={onKeyDown}
        style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }}
        {...handlers}
      >
        {rows.map((r) => (
          <div key={r.key} className={`tnav__row ${r.match ? 'is-match' : ''} ${r.key === current.key ? 'is-current' : ''}`}>
            <span className="tnav__year">{r.year}</span>
            <span className="tnav__bar" style={{ '--w': r.width } as CSSProperties} />
            <span className="tnav__marks">
              {r.facts > 0 && <span className="tnav__fact" />}
              {r.events > 0 && <span className="tnav__event" />}
            </span>
          </div>
        ))}
        <div className="tnav__head" ref={head} aria-hidden>
          <span className="tnav__label">{formatShortMonth(current.key)}</span>
        </div>
        {hoverRow && (
          <div className="tnav__hover" style={{ top: `${(rows.indexOf(hoverRow) + 0.5) * (100 / n)}%` }} aria-hidden>
            {formatShortMonth(hoverRow.key)}
            <span>{hoverRow.detail}</span>
          </div>
        )}
      </div>
    </nav>
  )
}
