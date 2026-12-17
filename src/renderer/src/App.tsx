import { useEffect, useRef, type CSSProperties } from 'react'
import { LensFilter } from './components/Orb/LensFilter'
import { TitleBar } from './shell/TitleBar'
import { NavBar } from './shell/NavBar'
import { destinations, hiddenRoutes, DEFAULT_PATH } from './router/routes'
import { useHashRoute } from './router/useHashRoute'
import { OnboardingScreen } from './screens/Onboarding/OnboardingScreen'
import { useOnboardingGate } from './screens/Onboarding/useOnboarding'
import './App.css'

const ONBOARDING_PATH = 'boas-vindas'

export function App() {
  const route = useHashRoute()
  const path = route.segments[0] ?? DEFAULT_PATH
  // the first run covers the app until it is finished or skipped; #/boas-vindas reopens it (Ajustes > Sobre)
  const [gate, setGate] = useOnboardingGate()
  const firstRun = !!gate && (gate.show || path === ONBOARDING_PATH)
  const dest = [...destinations, ...hiddenRoutes].find((d) => d.path === path) ?? destinations.find((d) => d.path === DEFAULT_PATH)!

  const { Screen } = dest
  // content arrives from the side the nav droplet travels from, so place stays spatial
  const order = destinations.findIndex((d) => d.path === dest.path)
  const prev = useRef(order)
  const enterX = order >= 0 && prev.current >= 0 ? Math.sign(order - prev.current) * 14 : 0
  useEffect(() => {
    prev.current = order
  }, [order])
  if (firstRun)
    return (
      <div className="app">
        <LensFilter />
        <TitleBar search={false} />
        <main className="app__main" id="conteudo">
          <div className="app__screen rm-fade">
            <OnboardingScreen initial={gate} onExit={setGate} />
          </div>
        </main>
      </div>
    )
  return (
    <div className="app">
      <LensFilter />
      <TitleBar search={!!gate && dest.path !== 'buscar'} />
      <main className="app__main" id="conteudo">
        {/* keyed: content settles in on destination change (CSS, never blocks input) */}
        {/* nothing until the first-run check answers, so a new person never sees Início flash by */}
        {gate && (
          <div className="app__screen rm-fade" key={dest.path} style={{ '--enter-x': `${enterX}px` } as CSSProperties}>
            <Screen />
          </div>
        )}
      </main>
      <NavBar active={dest.path} />
    </div>
  )
}
