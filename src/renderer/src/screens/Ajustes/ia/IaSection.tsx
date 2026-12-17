import { useState } from 'react'
import type { EngineStatus } from '../../../../../shared/api.ts'
import { useIpc } from '../../../data/useIpc'
import { useSaved } from '../kit/SavedNote'
import { SectionHero } from '../parts/SettingsGroup'
import { KeyForm } from './KeyForm'
import { RouteChips } from './RouteChips'
import { ModeChooser } from './mode/ModeChooser'
import { LocalEngine } from './local/LocalEngine'
import { CloudDisclosure } from './CloudDisclosure'
import { UsageSection } from './UsageSection'
import { EvalCases } from './EvalCases'
import { OptionalGeminiKey } from './OptionalGeminiKey'
import { heroTitle, keyName, mediaReadHere, modeInfo } from './engineText'

/** One short line under the title, only when there is something to do or to know. */
function heroBody(s: EngineStatus): string | null {
  if (s.missing === 'chave') return `Até a chave do ${keyName(s)} chegar, só a busca por palavras funciona.`
  if (s.missing) return 'Baixe o motor local abaixo; até lá, só a busca por palavras funciona.'
  return s.mode === 'local' ? 'Nada sai deste computador.' : null
}

/** #/ajustes/ia: the engine's state and where each job runs, the mode, the key or local engine, then spend and what leaves this computer. */
export function IaSection() {
  const status = useIpc('engine:status', [], ['engine:changed'])
  const [stamp, setStamp] = useState<unknown>(null)
  const [note, flash] = useSaved()
  const s = status.data
  const title = s ? heroTitle(s) : status.error ? 'Erro ao ler o motor' : 'Lendo…'

  return (
    <>
      <SectionHero id="ia" title={title} note={note}>
        {s && heroBody(s) && <p className="aj-hero__body">{heroBody(s)}</p>}
        {s?.keyFor && <KeyForm status={s} provider={s.keyFor} reload={status.reload} flash={flash} onTested={setStamp} />}
        {s && <RouteChips routes={s.routes} />}
      </SectionHero>
      {s && (
        <ModeChooser
          status={s}
          onSwitched={(mode) => {
            status.reload()
            flash(`Modo ${modeInfo(mode).name.toLowerCase()} em uso`)
          }}
        />
      )}
      {s && s.mode !== 'nuvem' && <LocalEngine mode={s.mode} />}
      {s?.mode === 'economico' && (!mediaReadHere(s) || s.keys.gemini.has) && <OptionalGeminiKey status={s} reload={status.reload} flash={flash} onTested={setStamp} />}
      <UsageSection stamp={stamp} />
      {s && <CloudDisclosure status={s} />}
      <EvalCases />
    </>
  )
}
