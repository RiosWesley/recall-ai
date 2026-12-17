import { useId, useState } from 'react'
import type { EngineMode, EngineStatus } from '../../../../../../shared/api.ts'
import { recall } from '../../../../data/bridge'
import { errorText } from '../../../../data/useIpc'
import { ConfirmDialog } from '../../kit/ConfirmDialog'
import { Block } from '../../parts/SettingsGroup'
import { MODES, modeInfo } from '../engineText'
import { ModeOption } from './ModeOption'
import './ModeChooser.css'

interface Props {
  status: EngineStatus
  /** after the switch: read the state again and say it applied */
  onSwitched: (mode: EngineMode) => void
}

/** Nuvem, misto or local. Switching asks first: it redoes the meaning search of every chat. */
export function ModeChooser({ status, onSwitched }: Props) {
  const name = useId()
  const [asking, setAsking] = useState<EngineMode | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
          {asking !== 'local' && !status.hasKey && <p>Este modo precisa da chave do Gemini, que você cola no alto desta seção.</p>}
          {asking !== 'nuvem' && <p>Precisa do motor local neste computador. Se faltar algo, o download aparece logo abaixo.</p>}
        </ConfirmDialog>
      )}
    </Block>
  )
}
