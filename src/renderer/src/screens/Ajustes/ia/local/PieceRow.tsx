import type { CSSProperties } from 'react'
import type { UiLocalPiece, UiLocalTask } from '../../../../../../shared/api.ts'
import { Glyph } from '../../kit/Glyph'
import { bytes } from '../engineText'

interface Props {
  piece: UiLocalPiece
  /** the mode chosen now needs it */
  needed: boolean
  /** this piece is downloading */
  task: UiLocalTask | null
  /** another download is running */
  busy: boolean
  onInstall: () => void
  onRemove?: () => void
  onCancel: () => void
}

const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })

/** One downloadable piece: what it does, its size, and installing, progress or removing. */
export function PieceRow({ piece, needed, task, busy, onInstall, onRemove, onCancel }: Props) {
  const share = task && task.total ? task.done / task.total : 0
  return (
    <li className={`aj-piece ${piece.installed ? 'is-in' : ''}`}>
      <div className="aj-piece__text">
        <span className="aj-piece__name">{piece.label}</span>
        <span className="aj-piece__role">
          {piece.role}
          {!needed && ' · não usado no modo atual'}
        </span>
      </div>
      {task ? (
        <div className="aj-piece__progress" role="status">
          <span className="aj-piece__bar" style={{ '--p': share } as CSSProperties} aria-hidden />
          <span className="aj-piece__nums rk-num">
            {bytes(task.done)} de {bytes(task.total)} · {pct.format(share)}
          </span>
          <button type="button" className="btn" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      ) : (
        <div className="aj-piece__side">
          <span className="aj-piece__state rk-num">
            {piece.installed && <Glyph name="check" size={14} />}
            {piece.system ? 'Já está no computador' : piece.installed ? 'Instalado' : bytes(piece.size)}
          </span>
          {piece.installed
            ? onRemove && (
                <button type="button" className="btn" disabled={busy} onClick={onRemove}>
                  Remover
                </button>
              )
            : (
                <button type="button" className="btn" disabled={busy} onClick={onInstall}>
                  <Glyph name="download" size={16} />
                  Baixar
                </button>
              )}
        </div>
      )}
    </li>
  )
}
