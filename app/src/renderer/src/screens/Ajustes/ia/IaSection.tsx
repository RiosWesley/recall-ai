import { useState } from 'react'
import { useIpc } from '../../../data/useIpc'
import { useSaved } from '../kit/SavedNote'
import { SectionHero } from '../parts/SettingsGroup'
import { KeyForm } from './KeyForm'
import { ModelChips } from './ModelChips'
import { CloudDisclosure } from './CloudDisclosure'
import { UsageSection } from './UsageSection'
import { EvalCases } from './EvalCases'

/** #/ajustes/ia: the engine's state and key first, then what it has spent, then exactly what leaves this computer. */
export function IaSection() {
  const status = useIpc('engine:status', [])
  const [stamp, setStamp] = useState<unknown>(null)
  const [note, flash] = useSaved()
  const s = status.data

  const title = s ? (s.configured ? 'Gemini conectado' : 'Gemini sem chave') : status.error ? 'Erro ao ler o motor' : 'Lendo…'
  const body = s
    ? s.configured
      ? s.source === 'ambiente'
        ? 'Usando a variável GEMINI_API_KEY deste computador.'
        : 'Chave guardada neste computador, criptografada pelo Windows.'
      : 'Sem chave, a busca por palavras funciona; busca por sentido, fatos, resumos e respostas esperam.'
    : undefined

  return (
    <>
      <SectionHero id="ia" title={title} note={note}>
        {body && <p className="aj-hero__body">{body}</p>}
        {s && <KeyForm status={s} reload={status.reload} flash={flash} onTested={setStamp} />}
        {s && <ModelChips models={s.models} />}
      </SectionHero>
      <UsageSection stamp={stamp} />
      <CloudDisclosure />
      <EvalCases />
    </>
  )
}
