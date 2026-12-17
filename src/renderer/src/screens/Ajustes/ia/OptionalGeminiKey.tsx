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
        <p className="aj-card__hint">{mediaHere ? 'Não usada: a mídia é lida neste computador.' : 'Lê áudios, fotos e vídeos no Gemini enquanto falta o leitor de mídia.'}</p>
        <KeyForm {...props} provider="gemini" />
      </div>
    </Block>
  )
}
