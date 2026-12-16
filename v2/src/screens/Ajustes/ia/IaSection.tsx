import { useState } from 'react'
import { useHashRoute } from '../../../router/useHashRoute'
import { useSaved } from '../kit/SavedNote'
import { SectionHead } from '../parts/SettingsGroup'
import { CloudEngine } from './CloudEngine'
import { EngineChoice, type Engine } from './EngineChoice'
import { LocalEngine } from './LocalEngine'
import { ServerEngine } from './ServerEngine'

const labels: Record<Engine, string> = { local: 'neste computador', servidor: 'no seu servidor de modelos', nuvem: 'na nuvem' }

/** #/ajustes/ia (?motor=servidor|nuvem to open on another engine) */
export function IaSection() {
  const initial = useHashRoute().params.get('motor') as Engine | null
  const [engine, setEngine] = useState<Engine>(initial === 'servidor' || initial === 'nuvem' ? initial : 'local')
  const [note, flash] = useSaved()
  return (
    <>
      <SectionHead title="Motor de IA" note={note} />
      <EngineChoice
        value={engine}
        onChange={(e) => {
          setEngine(e)
          // the server needs a tested address and the cloud a key: they confirm themselves
          if (e === 'local') flash(`A IA agora roda ${labels[e]}`)
        }}
      />
      {engine === 'local' && <LocalEngine onSaved={flash} />}
      {engine === 'servidor' && <ServerEngine onSaved={flash} />}
      {engine === 'nuvem' && <CloudEngine onSaved={flash} />}
    </>
  )
}
