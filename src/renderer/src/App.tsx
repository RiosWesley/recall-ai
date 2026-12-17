import { useEffect, useRef, type CSSProperties } from 'react'
import { LensFilter } from './components/Orb/LensFilter'
import { TitleBar } from './shell/TitleBar'
import { NavBar } from './shell/NavBar'
import { destinations, hiddenRoutes, DEFAULT_PATH } from './router/routes'
import { useHashRoute } from './router/useHashRoute'
import './App.css'

export function App() {
  const route = useHashRoute()
  const path = route.segments[0] ?? DEFAULT_PATH
  const dest = [...destinations, ...hiddenRoutes].find((d) => d.path === path) ?? destinations.find((d) => d.path === DEFAULT_PATH)!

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
      <TitleBar search={dest.path !== 'buscar'} />
      <main className="app__main" id="conteudo">
        {/* keyed: content settles in on destination change (CSS, never blocks input) */}
        <div className="app__screen rm-fade" key={dest.path} style={{ '--enter-x': `${enterX}px` } as CSSProperties}>
          <Screen />
        </div>
      </main>
      <NavBar active={dest.path} />
    </div>
  )
}
