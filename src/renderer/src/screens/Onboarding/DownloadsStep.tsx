import type { EngineMode } from '../../../../shared/api.ts'
import { Glyph } from '../Ajustes/kit/Glyph'
import { bytes } from '../Ajustes/ia/engineText'
import { PieceRow } from '../Ajustes/ia/local/PieceRow'
import type { useLocal } from '../Ajustes/ia/local/useLocal'
import { bytesLeft, optionalPieces, requiredPieces } from './pieces'
import { StepFoot } from './StepFoot'
import '../Ajustes/ia/local/LocalEngine.css'

/** the installer keeps this much free after a download (core/ai/local/download.ts) */
const RESERVE = 2e9

interface Props {
  mode: EngineMode
  modeName: string
  local: ReturnType<typeof useLocal>
  onBack: () => void
  onNext: () => void
}

/** What the chosen mode needs on this computer, with sizes, free space, progress and cancel; continuing does not wait for it. */
export function DownloadsStep({ mode, modeName, local, onBack, onNext }: Props) {
  const { status: s, task, error, install, cancel } = local
  if (!s) return <p className="ob-lead">{local.loadError ?? 'Lendo o que já está neste computador…'}</p>
  const required = requiredPieces(s, mode)
  const optional = optionalPieces(s, mode)
  const need = bytesLeft(required)
  const short = need > 0 && s.freeBytes - need < RESERVE
  const missing = required.filter((p) => !p.installed)
  const done = missing.length === 0

  return (
    <div className="ob-step">
      <h2 className="ob-title">{done ? 'Tudo pronto neste computador' : `O que o modo ${modeName} baixa`}</h2>
      <p className="ob-lead">
        {done
          ? 'O que este modo precisa já está aqui.'
          : `Um download só, de ${bytes(need)}, numa pasta à parte dos seus dados. Pode continuar enquanto ele baixa; as tarefas de IA esperam até terminar.`}
      </p>
      <section className="ob-card" aria-label="Downloads">
        <p className="aj-local-engine__facts">
          <span>
            <Glyph name="chip" size={16} />
            {s.gpu ? s.gpu : 'Sem placa NVIDIA: o motor usa Vulkan'}
          </span>
          <span className="rk-num">{bytes(s.freeBytes)} livres no disco</span>
        </p>
        <ul className="aj-pieces">
          {[...required, ...optional].map((p) => (
            <PieceRow key={p.id} piece={p} needed task={task?.target === p.id ? task : null} busy={!!task} onInstall={() => void install([p.id])} onCancel={cancel} />
          ))}
        </ul>
        {!done && !task && (
          <div className="ob-get">
            <button type="button" className="btn btn--primary" disabled={short} onClick={() => void install(missing.map((p) => p.id))}>
              <Glyph name="download" size={16} />
              Baixar tudo ({bytes(need)})
            </button>
            {short && <p className="ob-error">Falta espaço: o download precisa de {bytes(need)} e o disco precisa ficar com pelo menos {bytes(RESERVE)} livres.</p>}
          </div>
        )}
        {optional.length > 0 && <p className="ob-card__hint">Os opcionais leem áudios, fotos e vídeos neste computador; sem eles, o texto funciona igual.</p>}
        {error && (
          <p className="ob-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <StepFoot onBack={onBack} onNext={onNext} primary={done} nextLabel={done ? 'Continuar' : task ? 'Continuar enquanto baixa' : 'Continuar sem baixar'} />
    </div>
  )
}
