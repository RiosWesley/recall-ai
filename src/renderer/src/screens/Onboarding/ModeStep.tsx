import { useId, useState } from 'react'
import type { EngineMode, EngineStatus, UiMachine } from '../../../../shared/api.ts'
import { recall } from '../../data/bridge'
import { errorText } from '../../data/useIpc'
import { bytes } from '../Ajustes/ia/engineText'
import type { ModeFit } from './recommend'
import { ModeChoice } from './ModeChoice'
import { StepFoot } from './StepFoot'

interface Props {
  ranked: ModeFit[]
  machine: UiMachine
  engine: EngineStatus
  chosen: EngineMode
  /** conversations already stored: switching redoes their search */
  hasChats: boolean
  onChoose: (mode: EngineMode) => void
  onBack: () => void
  onNext: () => void
}

function machineLine(m: UiMachine) {
  const card = m.gpu ? `${m.gpu}${m.vramBytes ? ` com ${Math.round(m.vramBytes / 2 ** 30)} GB` : ''}` : 'sem placa de vídeo NVIDIA'
  return `Este computador: ${card}, ${Math.round(m.ramBytes / 2 ** 30)} GB de memória e ${bytes(m.freeBytes)} livres no disco.`
}

/** The modes, recommended first, as plain choices; continuing switches the engine to the one chosen. */
export function ModeStep({ ranked, machine, engine, chosen, hasChats, onChoose, onBack, onNext }: Props) {
  const name = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const next = async () => {
    setBusy(true)
    setError(null)
    try {
      if (engine.mode !== chosen) await recall.invoke('engine:setMode', chosen)
      onNext()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ob-step">
      <h2 className="ob-title">Como a IA vai rodar</h2>
      <p className="ob-lead">
        A IA lê as conversas para anotar fatos e resumos e escreve as respostas. Dá para trocar depois em Ajustes › Motor de IA. {machineLine(machine)}
      </p>
      <fieldset className="ob-modes" disabled={busy}>
        <legend className="visually-hidden">Onde a IA roda</legend>
        {ranked.map((f) => (
          <ModeChoice key={f.info.mode} fit={f} name={name} checked={chosen === f.info.mode} onPick={() => onChoose(f.info.mode)} />
        ))}
      </fieldset>
      {error && (
        <p className="ob-error" role="alert">
          {error}
        </p>
      )}
      <StepFoot
        onBack={onBack}
        onNext={() => void next()}
        busy={busy}
        nextLabel={`Usar ${ranked.find((f) => f.info.mode === chosen)?.info.name ?? chosen}`}
        note={hasChats && engine.mode !== chosen ? 'Trocar de modo refaz a busca por significado das conversas já guardadas.' : undefined}
      />
    </div>
  )
}
