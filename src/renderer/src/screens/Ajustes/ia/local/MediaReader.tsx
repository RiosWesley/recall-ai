import type { CSSProperties } from 'react'
import type { EngineMode, UiLocalPiece, UiLocalStatus } from '../../../../../../shared/api.ts'
import { Glyph } from '../../kit/Glyph'
import { bytes } from '../engineText'
import { useLocal } from './useLocal'
import './MediaReader.css'

/** The optional pieces a mode uses to read audio, photos and videos here that are not on this computer yet. */
export const mediaMissing = (s: UiLocalStatus | undefined, mode: EngineMode): UiLocalPiece[] =>
  s ? s.models.filter((p) => p.optional && !p.installed && p.neededBy.includes(mode)) : []

const names = (pieces: UiLocalPiece[]) => pieces.map((p) => (p.id === 'ffmpeg' ? 'o ffmpeg' : 'o leitor de áudio e imagem')).join(' e ')

/** "falta o leitor de áudio e imagem e o ffmpeg (1,1 GB)" */
export const mediaMissingText = (pieces: UiLocalPiece[]) => `falta ${names(pieces)} (${bytes(pieces.reduce((n, p) => n + p.size, 0))})`

interface Props {
  mode: EngineMode
  /** where it sits: inside a card it lies flat, alone it is its own card */
  flat?: boolean
}

/**
 * Says that audio, photos and videos wait because the media reader is not here, and downloads what is
 * missing in one click. Text work never waits for it. Renders nothing when nothing is missing.
 */
export function MediaReader({ mode, flat = false }: Props) {
  const { status, task, error, install, cancel } = useLocal()
  const missing = mediaMissing(status, mode)
  const mine = task && missing.some((p) => p.id === task.target) ? task : null
  if (!missing.length && !mine) return null
  const share = mine && mine.total ? mine.done / mine.total : 0

  return (
    <div className={`aj-media ${flat ? '' : 'aj-card'}`} role="group" aria-label="Leitor de mídia">
      <span className="aj-media__icon">
        <Glyph name="warn" size={18} />
      </span>
      <div className="aj-media__text">
        <p className="aj-media__title">Áudios, fotos e vídeos esperam o leitor de mídia</p>
        <p className="aj-media__body">
          Para ler mídia neste computador, {mediaMissingText(missing)}. Mensagens de texto, busca e respostas já funcionam sem ele.
        </p>
        {error && (
          <p className="aj-media__error" role="alert">
            {error}
          </p>
        )}
      </div>
      {mine ? (
        <div className="aj-media__progress" role="status">
          <span className="aj-media__bar" style={{ '--p': share } as CSSProperties} aria-hidden />
          <span className="rk-num">
            {bytes(mine.done)} de {bytes(mine.total)}
          </span>
          <button type="button" className="btn" onClick={cancel}>
            Cancelar
          </button>
        </div>
      ) : (
        <button type="button" className="btn" disabled={!!task} onClick={() => void install(missing.map((p) => p.id))}>
          Baixar o leitor de mídia
        </button>
      )}
    </div>
  )
}
