import { useEffect, useRef, type KeyboardEvent, type Ref } from 'react'
import type { ChatInfo } from '../model/chats'
import { EXPORT_HEADER } from '../model/extras'
import { SessionBlock } from './SessionBlock'
import type { SelectOpts } from './selection'
import './MessageStream.css'

interface Props {
  ref: Ref<HTMLDivElement>
  info: ChatInfo
  isCollapsed: (sessionId: string) => boolean
  onToggleSession: (id: string) => void
  selectedId?: string
  onSelect: (id: string | undefined, opts?: SelectOpts) => void
  query: string
  matchSet: Set<string>
  /** the stream's height changed (periods opened or closed, window resized) */
  onLayout: () => void
}

/** The original messages, period by period, faithful to the export. Arrow keys move between messages. */
export function MessageStream({ ref, info, isCollapsed, onToggleSession, selectedId, onSelect, query, matchSet, onLayout }: Props) {
  const inner = useRef<HTMLDivElement>(null)
  const layout = useRef(onLayout)
  layout.current = onLayout
  useEffect(() => {
    const ro = new ResizeObserver(() => layout.current())
    if (inner.current) ro.observe(inner.current)
    return () => ro.disconnect()
  }, [])

  const visible = () => info.sessions.filter((s) => !isCollapsed(s.id)).flatMap((s) => s.messages.map((m) => m.id))

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button, a, input')) return
    const ids = visible()
    if (!ids.length) return
    const at = selectedId ? ids.indexOf(selectedId) : -1
    let next: string | undefined
    if (e.key === 'ArrowDown') next = ids[at < 0 ? firstInView(e.currentTarget, ids) : Math.min(ids.length - 1, at + 1)]
    else if (e.key === 'ArrowUp') next = ids[at < 0 ? firstInView(e.currentTarget, ids) : Math.max(0, at - 1)]
    else if (e.key === 'Home') next = ids[0]
    else if (e.key === 'End') next = ids.at(-1)
    else return
    e.preventDefault()
    onSelect(next, { scroll: e.key === 'Home' || e.key === 'End' ? 'center' : 'nearest', focus: true })
  }

  return (
    <div className="stream" ref={ref} tabIndex={0} aria-label={`Mensagens de ${info.chat.name}`} onKeyDown={onKeyDown}>
      <div className="stream__inner" ref={inner}>
        <p className="stream__system">{EXPORT_HEADER}</p>
        {info.sessions.map((s) => (
          <SessionBlock
            key={s.id}
            session={s}
            collapsed={isCollapsed(s.id)}
            onToggle={() => onToggleSession(s.id)}
            selectedId={selectedId}
            onSelect={onSelect}
            query={query}
            matchSet={matchSet}
          />
        ))}
        {info.record && <p className="stream__end">Fim do export</p>}
      </div>
    </div>
  )
}

function firstInView(box: HTMLElement, ids: string[]) {
  const top = box.getBoundingClientRect().top
  const i = ids.findIndex((id) => (box.querySelector(`[data-mid="${id}"]`)?.getBoundingClientRect().top ?? -1) >= top)
  return Math.max(0, i)
}
