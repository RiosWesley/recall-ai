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
import { heroTitle, modeInfo } from './engineText'

function heroBody(s: EngineStatus): string {
  if (s.missing === 'chave') return 'Sem chave, a busca por palavras funciona; busca por sentido, fatos, resumos e respostas esperam.'
  if (s.missing) return 'Baixe o motor local logo abaixo. Até lá, a busca por palavras funciona e as tarefas de IA esperam.'
  if (s.mode === 'local') return 'Leitura, busca e respostas rodam neste computador. Nada das conversas sai daqui.'
  const key = s.source === 'ambiente' ? 'Chave da variável GEMINI_API_KEY deste computador.' : 'Chave guardada neste computador, criptografada pelo Windows.'
  return s.mode === 'misto' ? `Fatos, resumos e perfis vão ao Gemini pelo Flex; a busca por significado roda aqui. ${key}` : key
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
        {s && <p className="aj-hero__body">{heroBody(s)}</p>}
        {s && s.mode !== 'local' && <KeyForm status={s} reload={status.reload} flash={flash} onTested={setStamp} />}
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
      <UsageSection stamp={stamp} />
      {s && <CloudDisclosure mode={s.mode} />}
      <EvalCases />
    </>
  )
}
