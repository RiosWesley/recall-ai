import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { data } from '../fixtures/index.ts'
import { destinations } from '../router/routes'
import { navigate } from '../router/useHashRoute'
import { Icon, type IconName } from '../components/Icon/Icon'
import { PersonOrb } from '../components/PersonOrb/PersonOrb'
import './CommandPalette.css'

interface Item {
  key: string
  label: string
  hint?: string
  icon?: IconName
  personId?: string
  path: string
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function buildItems(q: string): { group: string; items: Item[] }[] {
  const nq = norm(q.trim())
  if (!nq) {
    return [
      { group: 'Perguntas salvas', items: data.questions.map((x) => ({ key: x.id, label: x.question, icon: 'ask', path: `/perguntar?id=${x.id}` })) },
      { group: 'Ir para', items: destinations.map((d) => ({ key: d.path, label: d.label, icon: 'chevronRight', path: `/${d.path}` })) },
    ]
  }
  const enc = encodeURIComponent(q.trim())
  const people = data.people
    .filter((p) => !p.isUser && norm(`${p.name} ${p.relation}`).includes(nq))
    .slice(0, 5)
    .map((p) => ({ key: p.id, label: p.name, hint: p.relation, personId: p.id, path: `/pessoas/${p.id}` }))
  const places = destinations
    .filter((d) => norm(d.label).includes(nq))
    .map((d) => ({ key: d.path, label: d.label, icon: 'chevronRight' as IconName, path: `/${d.path}` }))
  return [
    {
      group: 'Nas suas conversas',
      items: [
        { key: 'buscar', label: `Buscar “${q.trim()}”`, icon: 'search', path: `/buscar?q=${enc}` },
        { key: 'perguntar', label: `Perguntar “${q.trim()}”`, icon: 'ask', path: `/perguntar?q=${enc}` },
      ],
    },
    ...(people.length ? [{ group: 'Pessoas', items: people }] : []),
    ...(places.length ? [{ group: 'Ir para', items: places }] : []),
  ]
}

/** Ctrl+K surface. Morphs out of the title-bar bead (shared name "command"). */
export function CommandPalette({ onClose, onCloseNow }: { onClose: () => void; onCloseNow: () => void }) {
  const [q, setQ] = useState('')
  const [index, setIndex] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const groups = useMemo(() => buildItems(q), [q])
  const flat = groups.flatMap((g) => g.items)

  // native modal dialog: focus trap and inert background for free; focus returns on close
  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.showModal()
    input.current?.focus()
    return () => {
      const back = previous && previous !== document.body && previous.isConnected ? previous : null
      // the bead is hidden until the close commits, so focus on the next frame
      requestAnimationFrame(() => (back ?? document.querySelector<HTMLElement>('.cmdtrigger__bead button'))?.focus({ preventScroll: true }))
    }
  }, [])
  useEffect(() => setIndex(0), [q])

  const choose = (item: Item) => {
    onCloseNow()
    navigate(item.path)
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') setIndex((i) => (i + 1) % flat.length)
    else if (e.key === 'ArrowUp') setIndex((i) => (i - 1 + flat.length) % flat.length)
    else if (e.key === 'Enter' && flat[index]) choose(flat[index])
    else if (e.key === 'Escape') onClose()
    else return
    e.preventDefault()
  }

  let n = -1
  return (
    <dialog
      ref={dialog}
      className="palette"
      aria-label="Buscar ou perguntar"
      style={{ viewTransitionName: 'command' }}
      onKeyDown={onKey}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="palette__surface">
        <div className="palette__field">
          <Icon name="search" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar, perguntar ou ir para…"
            aria-label="Buscar ou perguntar"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={flat[index] ? `pal-${flat[index].key}` : undefined}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette__list" id="palette-list" role="listbox">
          {groups.map((g) => (
            <div key={g.group} role="group" aria-label={g.group}>
              <p className="palette__group t-label">{g.group}</p>
              {g.items.map((item) => {
                n++
                const i = n
                return (
                  <div
                    key={item.key}
                    id={`pal-${item.key}`}
                    role="option"
                    aria-selected={i === index}
                    className={`palette__item ${i === index ? 'is-active' : ''}`}
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => choose(item)}
                  >
                    {item.personId ? <PersonOrb personId={item.personId} size={28} /> : <span className="palette__icon"><Icon name={item.icon ?? 'chevronRight'} size={18} /></span>}
                    <span className="palette__label">{item.label}</span>
                    {item.hint && <span className="palette__hint">{item.hint}</span>}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </dialog>
  )
}
