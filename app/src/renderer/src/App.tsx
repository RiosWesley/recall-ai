import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { LensFilter } from './components/Orb/LensFilter'
import { TitleBar } from './shell/TitleBar'
import { NavBar } from './shell/NavBar'
import { CommandPalette } from './shell/CommandPalette'
import { destinations, hiddenRoutes, DEFAULT_PATH } from './router/routes'
import { useHashRoute } from './router/useHashRoute'
import { morph } from './lib/morph'
import './App.css'

export function App() {
  const route = useHashRoute()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const path = route.segments[0] ?? DEFAULT_PATH
  const dest = [...destinations, ...hiddenRoutes].find((d) => d.path === path) ?? destinations.find((d) => d.path === DEFAULT_PATH)!

  const open = useCallback(() => morph(() => setPaletteOpen(true)), [])
  const close = useCallback(() => morph(() => setPaletteOpen(false)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (paletteOpen) close()
        else open()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paletteOpen, open, close])

  const { Screen } = dest
  // content arrives from the side the nav droplet travels from, so place stays spatial
  const order = destinations.findIndex((d) => d.path === dest.path)
  const prev = useRef(order)
  const enterX = order >= 0 && prev.current >= 0 ? Math.sign(order - prev.current) * 14 : 0
  useEffect(() => {
    prev.current = order
  }, [order])
  return (
    <div className="app">
      <LensFilter />
      <TitleBar paletteOpen={paletteOpen} onOpenPalette={open} />
      <main className="app__main" id="conteudo">
        {/* keyed: content settles in on destination change (CSS, never blocks input) */}
        <div className="app__screen rm-fade" key={dest.path} style={{ '--enter-x': `${enterX}px` } as CSSProperties}>
          <Screen />
        </div>
      </main>
      <NavBar active={dest.path} />
      {paletteOpen && <CommandPalette onClose={close} onCloseNow={() => setPaletteOpen(false)} />}
    </div>
  )
}
