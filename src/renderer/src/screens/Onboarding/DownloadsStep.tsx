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
      <h2 className="ob-title">{done ? 'Tudo baixado' : `Downloads do modo ${modeName}`}</h2>
      {!done && <p className="ob-lead">{bytes(need)} no total. Dá para continuar enquanto baixa.</p>}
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
            {short && <p className="ob-error">Falta espaço: libere {bytes(need + RESERVE - s.freeBytes)} no disco.</p>}
          </div>
        )}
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
