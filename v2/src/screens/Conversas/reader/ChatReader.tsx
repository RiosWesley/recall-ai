import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { messageById, personById } from '../../../fixtures/index.ts'
import { navigate, useHashRoute } from '../../../router/useHashRoute'
import type { ChatInfo } from '../model/chats'
import { norm } from '../model/format'
import { ReaderHeader } from './ReaderHeader'
import { ProcessingNotice } from './ProcessingNotice'
import { TimeNavigator } from './TimeNavigator'
import { MessageStream } from './MessageStream'
import { DerivedPanel } from './DerivedPanel'
import { RemoveDialog } from './RemoveDialog'
import type { SelectOpts } from './selection'
import './ChatReader.css'

interface Props {
  info: ChatInfo
  startCollapsed: boolean
  startRemoving: boolean
  onRemove: (chatId: string) => void
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const typing = (el: Element | null) => !!el && (el.matches('input, textarea, select, [contenteditable="true"]') || !!el.closest('dialog'))

/** Read one conversation as a record: stream, time navigator, what was derived, search, and the chat's actions. */
export function ChatReader({ info, startCollapsed, startRemoving, onRemove }: Props) {
  const chatId = info.chat.id
  // Read ?m here, not from the parent: select() rewrites ?m with replaceState, and only this
  // component re-renders on that, so the router's last-seen hash stays current and a later
  // link to this same chat (with or without ?m) is seen as a change.
  const messageId = useHashRoute().params.get('m') ?? undefined
  const valid = (id?: string) => (id && messageById.get(id)?.chatId === chatId ? id : undefined)
  const sessionOf = useCallback((id: string) => info.sessions.find((s) => s.messages.some((m) => m.id === id))?.id, [info])

  const scroller = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [selectedId, setSelectedId] = useState(() => valid(messageId))
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    if (!startCollapsed) return new Set()
    const keep = selectedId && sessionOf(selectedId)
    return new Set(info.sessions.map((s) => s.id).filter((id) => id !== keep))
  })
  const [query, setQuery] = useState('')
  const [matchIndex, setMatchIndex] = useState(0)
  const [removing, setRemoving] = useState(startRemoving)
  const [layoutVersion, setLayoutVersion] = useState(0)

  const matches = useMemo(() => {
    const q = norm(query.trim())
    if (q.length < 2) return []
    return info.messages.filter((m) => norm(m.text).includes(q) || norm(personById.get(m.senderId)?.name ?? '').includes(q)).map((m) => m.id)
  }, [query, info])
  const matchSet = useMemo(() => new Set(matches), [matches])
  // while searching, periods with a match open so every hit is readable
  const openForSearch = useMemo(() => new Set(matches.map(sessionOf)), [matches, sessionOf])
  const isCollapsed = useCallback((id: string) => collapsed.has(id) && !openForSearch.has(id), [collapsed, openForSearch])

  const element = (id: string) => scroller.current?.querySelector<HTMLElement>(`[data-mid="${id}"]`)
  const center = useCallback((id: string, smooth: boolean) => {
    const el = element(id)
    const box = scroller.current
    if (!el || !box) return
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    box.scrollTo({ top: top - box.clientHeight / 2 + el.offsetHeight / 2, behavior: smooth && !reduced() ? 'smooth' : 'auto' })
  }, [])

  const select = useCallback(
    (id: string | undefined, opts: SelectOpts = {}) => {
      setSelectedId(id)
      history.replaceState(null, '', `#/conversas/${chatId}${id ? `?m=${id}` : ''}`)
      if (!id) return
      const sid = sessionOf(id)
      if (sid && collapsed.has(sid)) {
        setCollapsed((c) => new Set([...c].filter((x) => x !== sid)))
      }
      requestAnimationFrame(() => {
        if (opts.scroll === 'nearest') element(id)?.scrollIntoView({ block: 'nearest' })
        else if (opts.scroll) center(id, opts.scroll === 'center-smooth')
        if (opts.focus) element(id)?.focus({ preventScroll: true })
      })
    },
    [chatId, collapsed, sessionOf, center],
  )

  // deep link: land centred on the message before first paint, neighbours visible
  useLayoutEffect(() => {
    if (!selectedId) return
    center(selectedId, false)
    // the web font can land after this first layout and shift rows; re-centre once if nobody has scrolled since
    const landed = scroller.current?.scrollTop
    document.fonts?.ready.then(() => {
      if (scroller.current?.scrollTop === landed) center(selectedId, false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // a later link into this same chat (e.g. from the palette) re-targets; without ?m it opens clean
  useEffect(() => {
    const id = valid(messageId)
    if (id !== selectedId) select(id, { scroll: 'center-smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageId])

  // search: jump to the current hit
  useEffect(() => {
    if (matches.length) select(matches[Math.min(matchIndex, matches.length - 1)], { scroll: 'center-smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches, matchIndex])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.palette') || removing) return
      if (e.key === '/' && !typing(document.activeElement)) {
        e.preventDefault()
        search.current?.focus()
        search.current?.select()
      } else if (e.key === 'Escape' && !typing(document.activeElement)) {
        if (selectedId) select(undefined)
        else navigate('/conversas')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [removing, selectedId, select])

  const toggleSession = (id: string) =>
    setCollapsed((c) => {
      const next = new Set(c)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const allCollapsed = collapsed.size === info.sessions.length
  const toggleAll = () => setCollapsed(allCollapsed ? new Set() : new Set(info.sessions.map((s) => s.id)))

  return (
    <div className="reader">
      <ReaderHeader
        info={info}
        summariesOn={allCollapsed}
        onToggleSummaries={toggleAll}
        onReimport={() => navigate(`/importar?conversa=${chatId}`)}
        onRemove={() => setRemoving(true)}
        searchRef={search}
        query={query}
        onQuery={(q) => {
          setQuery(q)
          setMatchIndex(0)
        }}
        matchCount={matches.length}
        matchIndex={Math.min(matchIndex, Math.max(0, matches.length - 1))}
        onStep={(d) => setMatchIndex((i) => (i + d + matches.length) % Math.max(1, matches.length))}
      />
      {info.processing && <ProcessingNotice processing={info.processing} />}
      <div className="reader__body">
        <TimeNavigator info={info} scrollerRef={scroller} matchIds={matches} layoutVersion={layoutVersion} onJumpTo={(id) => select(id, { scroll: 'center-smooth' })} />
        <MessageStream
          ref={scroller}
          info={info}
          isCollapsed={isCollapsed}
          onToggleSession={toggleSession}
          selectedId={selectedId}
          onSelect={select}
          query={query}
          matchSet={matchSet}
          onLayout={() => setLayoutVersion((v) => v + 1)}
        />
        <DerivedPanel info={info} selectedId={selectedId} onSelect={(id) => select(id, { scroll: 'center-smooth' })} onClear={() => select(undefined)} />
      </div>
      {removing && <RemoveDialog info={info} onCancel={() => setRemoving(false)} onConfirm={() => onRemove(chatId)} />}
    </div>
  )
}
