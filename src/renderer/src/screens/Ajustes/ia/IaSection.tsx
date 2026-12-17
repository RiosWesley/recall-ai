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
import { heroTitle, keyName, modeInfo } from './engineText'
import { KEY_PROVIDERS } from '../../../../../shared/engineModes.ts'

function heroBody(s: EngineStatus): string {
  if (s.missing === 'chave') return `Sem a chave do ${keyName(s)}, a busca por palavras funciona; busca por sentido, fatos, resumos e respostas esperam.`
  if (s.missing) return 'Baixe o motor local logo abaixo. Até lá, a busca por palavras funciona e as tarefas de IA esperam.'
  if (s.mode === 'local' || !s.keyFor) return 'Leitura, busca e respostas rodam neste computador. Nada das conversas sai daqui.'
  const key =
    s.keys[s.keyFor].source === 'ambiente'
      ? `Chave da variável ${KEY_PROVIDERS[s.keyFor].env} deste computador.`
      : 'Chave guardada neste computador, criptografada pelo Windows.'
  if (s.mode === 'economico') return `Fatos, resumos, perfis e respostas vão ao DeepSeek V4.1 Flash pelo OpenRouter; a busca por significado roda aqui. ${key}`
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
      {s?.mode === 'economico' && <OptionalGeminiKey status={s} reload={status.reload} flash={flash} onTested={setStamp} />}
      <UsageSection stamp={stamp} />
      {s && <CloudDisclosure status={s} />}
      <EvalCases />
    </>
  )
}
