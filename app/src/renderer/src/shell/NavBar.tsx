import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { destinations } from '../router/routes'
import { navigate } from '../router/useHashRoute'
import { Bead } from '../components/Bead/Bead'
import { Orb } from '../components/Orb/Orb'
import './NavBar.css'

const left = destinations.slice(0, 4)
const right = destinations.slice(5)

/**
 * Flat, opaque bottom bar. Importar is the glass "+" bead breaking the top edge.
 * One droplet sits under the active label (never behind it) and flows to the
 * next one with a retargetable CSS transition, so rapid switching stays smooth.
 */
export function NavBar({ active }: { active: string }) {
  const nav = useRef<HTMLElement>(null)
  const [dropX, setDropX] = useState<number>()
  const drop = useRef<HTMLSpanElement>(null)
  const lastX = useRef<number>(undefined)

  // the droplet is liquid: it stretches along its path and pulls back round as it lands
  useLayoutEffect(() => {
    const from = lastX.current
    lastX.current = dropX
    if (from === undefined || dropX === undefined || from === dropX || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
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
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [active])

  const go = (e: MouseEvent, path: string) => {
    e.preventDefault()
    navigate(`/${path}`)
  }
  const item = (d: (typeof destinations)[number]) => (
    <li key={d.path}>
      <a href={`#/${d.path}`} aria-current={d.path === active ? 'page' : undefined} onClick={(e) => go(e, d.path)}>
        {d.label}
      </a>
    </li>
  )
  const importing = active === 'importar'
  return (
    <nav className="navbar" aria-label="Principal" ref={nav}>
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
