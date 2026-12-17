import { useState } from 'react'
import type { EngineMode, UiLocalPiece } from '../../../../../../shared/api.ts'
import { ConfirmDialog } from '../../kit/ConfirmDialog'
import { Glyph } from '../../kit/Glyph'
import { Block } from '../../parts/SettingsGroup'
import { bytes } from '../engineText'
import { PieceRow } from './PieceRow'
import { useLocal } from './useLocal'
import './LocalEngine.css'

/** the installer keeps this much free after a download (download.ts) */
const RESERVE = 2e9

/** The local engine: the GPU, free disk, each piece to download or remove, and the download running now. */
export function LocalEngine({ mode }: { mode: EngineMode }) {
  const { status: s, loadError, task, error, install, remove, cancel } = useLocal()
  const [removing, setRemoving] = useState<UiLocalPiece | null>(null)
  if (!s) return <Block title="Motor local">{<p className="aj-usage__empty">{loadError ?? 'Lendo…'}</p>}</Block>

  const pieces = [s.runtime, ...s.models]
  // optional pieces (reading media) are offered row by row, not in the main download
  const missing = pieces.filter((p) => !p.installed && !p.optional && p.neededBy.includes(mode))
  const need = missing.reduce((n, p) => n + p.size, 0)
  const short = need > 0 && s.freeBytes - need < RESERVE
  const loaded = s.models.find((m) => s.loaded && m.id === s.loaded.replace(/-thinking$/, ''))

  return (
    <Block title="Motor local">
      <div className="aj-card aj-local-engine">
        <p className="aj-local-engine__facts">
          <span>
            <Glyph name="chip" size={16} />
            {s.gpu ? `${s.gpu}, com CUDA` : 'Nenhuma placa NVIDIA encontrada: o motor usa Vulkan, mais lento'}
          </span>
          <span className="rk-num">{bytes(s.freeBytes)} livres no disco</span>
          {loaded && <span>{loaded.label} carregado na placa agora</span>}
        </p>
        <ul className="aj-pieces">
          {pieces.map((p) => (
            <PieceRow
              key={p.id}
              piece={p}
              needed={p.neededBy.includes(mode)}
              task={task?.target === p.id ? task : null}
              busy={!!task}
              onInstall={() => void install([p.id])}
              onRemove={p.id === 'runtime' || p.id === 'ffmpeg' ? undefined : () => setRemoving(p)}
              onCancel={cancel}
            />
          ))}
        </ul>
        {missing.length > 0 && !task && (
          <div className="aj-local-engine__get">
            <button type="button" className="btn btn--primary" disabled={short} onClick={() => void install(missing.map((p) => p.id))}>
              <Glyph name="download" size={16} />
              Baixar o que falta ({bytes(need)})
            </button>
            <p className="aj-card__hint">
              {short
                ? `Falta espaço: o download precisa de ${bytes(need)} e o disco precisa ficar com pelo menos ${bytes(RESERVE)} livres.`
                : 'Fica fora da pasta de dados do Recall. Um download interrompido continua de onde parou.'}
            </p>
          </div>
        )}
        {error && (
          <p className="aj-cloud__error" role="alert">
            {error}
          </p>
        )}
      </div>
      {removing && (
        <ConfirmDialog title={`Remover ${removing.label}?`} confirmLabel="Remover" danger onConfirm={() => void remove(removing.id)} onClose={() => setRemoving(null)}>
          <p>Libera {bytes(removing.size)} no disco.</p>
          {removing.neededBy.includes(mode) && <p>O modo atual usa este modelo: as tarefas de IA esperam até ele ser baixado de novo.</p>}
        </ConfirmDialog>
      )}
    </Block>
  )
}
