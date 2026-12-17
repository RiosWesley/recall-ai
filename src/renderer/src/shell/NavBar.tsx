import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { destinations } from '../router/routes'
import { navigate } from '../router/useHashRoute'
import { Bead } from '../components/Bead/Bead'
import { Icon } from '../components/Icon/Icon'
import { useSidePanelOpen } from '../lib/sidePanel'
import { Orb } from '../components/Orb/Orb'
import './NavBar.css'
import { reducedMotion } from '../lib/appearance'

const left = destinations.slice(0, 4)
const right = destinations.slice(5)
/** a little longer than the dock takes to change shape (--dur-3) */
const SETTLE_MS = 400

/**
 * The floating dock. Importar is the glass "+" bead breaking the top edge.
 * One droplet sits under the active label (never behind it) and flows to the
 * next one with a retargetable CSS transition, so rapid switching stays smooth.
 * Only the current destination shows its word; the others are icons with a tooltip.
 * While a side sheet is open that word hides too, to stay out of its way.
 */
export function NavBar({ active }: { active: string }) {
  const nav = useRef<HTMLElement>(null)
  const [dropX, setDropX] = useState<number>()
  const drop = useRef<HTMLSpanElement>(null)
  const lastX = useRef<number>(undefined)
  const compact = useSidePanelOpen()

  // the droplet is liquid: it stretches along its path and pulls back round as it lands
  useLayoutEffect(() => {
    const from = lastX.current
    lastX.current = dropX
    if (from === undefined || dropX === undefined || from === dropX || reducedMotion()) return
    const stretch = Math.min(2.6, 1 + Math.abs(dropX - from) / 120)
    drop.current?.firstElementChild?.animate(
      [{ transform: 'none' }, { transform: `scale(${stretch}, ${1 / Math.sqrt(stretch)})`, offset: 0.35 }, { transform: 'none' }],
      { duration: 250, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    )
  }, [dropX])

  useLayoutEffect(() => {
    const place = () => {
      const target = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
      if (!target || !nav.current) return setDropX(undefined)
      const r = target.getBoundingClientRect()
      setDropX(r.left - nav.current.getBoundingClientRect().left + r.width / 2)
    }
    place()
    // the dock changes width as it shrinks to icons and back: the droplet follows until it has settled
    const until = performance.now() + SETTLE_MS
    let frame = requestAnimationFrame(function follow() {
      place()
      if (performance.now() < until) frame = requestAnimationFrame(follow)
    })
    // frames stop while the window is hidden or busy: one late look catches whatever they missed
    const late = setTimeout(place, SETTLE_MS + 100)
    window.addEventListener('resize', place)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(late)
      window.removeEventListener('resize', place)
    }
  }, [active, compact])

  const go = (e: MouseEvent, path: string) => {
    e.preventDefault()
    navigate(`/${path}`)
  }
  const item = (d: (typeof destinations)[number]) => (
    <li key={d.path}>
      <a href={`#/${d.path}`} aria-current={d.path === active ? 'page' : undefined} title={compact || d.path !== active ? d.label : undefined} onClick={(e) => go(e, d.path)}>
        <span className="navbar__icon">
          <Icon name={d.icon} size={18} />
        </span>
        <span className="navbar__label">
          <span>{d.label}</span>
        </span>
      </a>
    </li>
  )
  const importing = active === 'importar'
  return (
    <nav className={`navbar ${compact ? 'is-compact' : ''}`} aria-label="Principal" ref={nav}>
      <ul className="navbar__group navbar__group--left">{left.map(item)}</ul>
      <div className={`navbar__import ${importing ? 'is-active' : ''}`}>
        <Bead icon="plus" label="Importar conversa" size={52} aria-current={importing ? 'page' : undefined} onClick={() => navigate('/importar')} />
      </div>
      <ul className="navbar__group navbar__group--right">{right.map(item)}</ul>
      {dropX !== undefined && !importing && (
        <span className="navbar__drop" ref={drop} style={{ translate: `${dropX}px 0` }} aria-hidden>
          <Orb size={8} lens={false} highlight={0.8} glow="var(--fam-noir-2)">
            <span className="navbar__drop-fill" />
          </Orb>
        </span>
      )}
    </nav>
  )
}
