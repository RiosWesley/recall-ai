import type { EngineStatus } from '../../../../../shared/api.ts'
import { Block } from '../parts/SettingsGroup'
import { KeyForm } from './KeyForm'

interface Props {
  status: EngineStatus
  reload: () => void
  flash: (text: string) => void
  onTested: (result: { ok: boolean; message: string } | null) => void
}

/** In the economical mode, a Gemini key is optional: it reads media while the local reader is not here. */
export function OptionalGeminiKey(props: Props) {
  const mediaHere = props.status.routes.some((r) => r.work === 'midia' && r.where === 'local')
  return (
    <Block title="Chave do Gemini, opcional">
      <div className="aj-card">
        <p className="aj-card__hint">
          {mediaHere
            ? 'Áudios, fotos e vídeos são lidos neste computador pelo leitor de mídia. Uma chave do Gemini só seria usada se ele fosse removido.'
            : 'Sem o leitor de mídia neste computador, áudios, fotos e vídeos podem ser lidos pelo Gemini Flex com esta chave, e só eles vão para o Google. Sem ela e sem o leitor, a mídia espera.'}
        </p>
        <KeyForm {...props} provider="gemini" />
      </div>
    </Block>
  )
}
