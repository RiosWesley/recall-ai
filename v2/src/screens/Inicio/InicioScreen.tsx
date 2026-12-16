import { useMemo, useState } from 'react'
import { NOW } from '../../fixtures/index.ts'
import { ago } from '../LinhaDoTempo/moments'
import { useHashRoute } from '../../router/useHashRoute'
import { MemoryCluster, type ClusterItem } from './MemoryCluster'
import { slots } from './clusterLayout'
import { FeaturedMemory } from './FeaturedMemory'
import { RecentImport } from './RecentImport'
import { PeoplePulse } from './PeoplePulse'
import { PendingMerge } from './PendingMerge'
import { SuggestedQuestions } from './SuggestedQuestions'
import { InicioEmpty } from './InicioEmpty'
import { onThisDay, pendingMerge, recentMoments, suggestedQuestions } from './model'
import './InicioScreen.css'

const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(NOW))
const yearsAgo = (n: number) => (n === 1 ? 'Nesta semana, há um ano' : `Nesta semana, há ${n} anos`)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Route: #/inicio, or #/inicio?estado=vazio for a fresh install. */
export function InicioScreen() {
  const { params } = useHashRoute()
  if (params.get('estado') === 'vazio') return <InicioEmpty />
  return <InicioHome />
}

function InicioHome() {
  const { remembered, items } = useMemo(() => {
    const remembered = onThisDay()
    const recent = recentMoments(new Set(remembered.map((r) => r.moment.id)), slots.length - remembered.length)
    const items: ClusterItem[] = [
      ...remembered.map((r) => ({ moment: r.moment, when: yearsAgo(r.yearsAgo) })),
      ...recent.map((m) => ({ moment: m, when: capital(ago(m.date)) })),
    ]
    return { remembered, items }
  }, [])
  const [selectedId, setSelectedId] = useState(items[0].moment.id)
  const selected = items.find((i) => i.moment.id === selectedId)!
  const lead = remembered.find((r) => r.moment.id === selectedId)?.anchorId
  const merge = pendingMerge()

  return (
    <div className="inicio">
      <div className="inicio__inner">
        <section className="inicio__hero" aria-label="Lembranças">
          <MemoryCluster items={items} selectedId={selectedId} onSelect={setSelectedId} />
          <div className="inicio__story">
            <p className="t-label">{capital(today)}</p>
            <h1 className="t-display">Lembranças</h1>
            <FeaturedMemory key={selectedId} moment={selected.moment} when={selected.when} leadId={lead} />
          </div>
        </section>

        <div className="inicio__band">
          <RecentImport />
          <PeoplePulse />
          <div className="inicio__side">
            {merge && <PendingMerge merge={merge} />}
            <SuggestedQuestions questions={suggestedQuestions} />
          </div>
        </div>
      </div>
    </div>
  )
}
