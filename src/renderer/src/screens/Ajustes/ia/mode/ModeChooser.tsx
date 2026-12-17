import { useId, useState } from 'react'
import type { EngineMode, EngineStatus } from '../../../../../../shared/api.ts'
import { recall } from '../../../../data/bridge'
import { errorText } from '../../../../data/useIpc'
import { ConfirmDialog } from '../../kit/ConfirmDialog'
import { Block } from '../../parts/SettingsGroup'
import { MODES, mediaReadHere, modeInfo } from '../engineText'
import { KEY_PROVIDERS } from '../../../../../../shared/engineModes.ts'
import { ModeOption } from './ModeOption'
import { MediaReader, mediaMissing, mediaMissingText } from '../local/MediaReader'
import { useLocal } from '../local/useLocal'
import './ModeChooser.css'

interface Props {
  status: EngineStatus
  /** after the switch: read the state again and say it applied */
  onSwitched: (mode: EngineMode) => void
}

/** Econômico, nuvem, misto or local. Switching asks first: it redoes the meaning search of every chat. */
export function ModeChooser({ status, onSwitched }: Props) {
  const name = useId()
  const [asking, setAsking] = useState<EngineMode | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const local = useLocal().status

  const confirm = async (mode: EngineMode) => {
    setBusy(true)
    setError(null)
    try {
      await recall.invoke('engine:setMode', mode)
      onSwitched(mode)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Block title="Onde o Recall trabalha">
      <fieldset className="aj-card aj-modes" disabled={busy}>
        <legend className="visually-hidden">Modo do motor de IA</legend>
        {MODES.map((m) => (
          <ModeOption key={m.mode} info={m} name={name} checked={status.mode === m.mode} onPick={() => setAsking(m.mode)} />
        ))}
        {mediaReadHere(status) && <MediaReader mode={status.mode} flat />}
        <p className="aj-modes__foot">
          Trocar de modo refaz a busca por significado de todas as conversas com o modelo do novo modo; enquanto isso, a busca por palavras continua. Fatos, resumos e perfis já
          guardados ficam como estão.
        </p>
      </fieldset>
      {error && (
        <p className="aj-cloud__error" role="alert">
          {error}
        </p>
      )}
      {asking && (
        <ConfirmDialog title={`Trocar para ${modeInfo(asking).name}?`} confirmLabel={`Usar ${modeInfo(asking).name}`} onConfirm={() => void confirm(asking)} onClose={() => setAsking(null)}>
          <p>{modeInfo(asking).line}</p>
          <p>A busca por significado de todas as conversas é refeita com o modelo deste modo. O que estiver sendo processado agora continua no novo motor.</p>
          <NeedsNote mode={asking} status={status} />
          {mediaMissing(local, asking).length > 0 && (
            <p>Para ler áudios, fotos e vídeos neste computador, {mediaMissingText(mediaMissing(local, asking))}. Sem ele, o texto funciona normalmente e a mídia espera.</p>
          )}
        </ConfirmDialog>
      )}
    </Block>
  )
}

/** The key and downloads the mode needs that are not here yet. */
function NeedsNote({ mode, status }: { mode: EngineMode; status: EngineStatus }) {
  const needs = modeInfo(mode).needs
  const key = needs.key && !status.keys[needs.key].has ? KEY_PROVIDERS[needs.key].name : null
  return (
    <>
      {key && <p>Este modo precisa da chave do {key}, que você cola no alto desta seção depois de trocar.</p>}
      {needs.downloadText && <p>Precisa de {needs.downloadText} neste computador. Se faltar algo, o download aparece logo abaixo.</p>}
    </>
  )
}
