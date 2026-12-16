import { useState } from 'react'
import { plural } from '../../../lib/format'
import { ConfirmDialog } from '../../Ajustes/kit/ConfirmDialog'
import { eta, KIND_ORDER, kinds, rebuildCost, type Kind } from '../queue'
import './RebuildDialog.css'

interface Props {
  initial?: Kind
  onClose: () => void
  onConfirm: (kind: Kind) => void
}

/** Explicit, explained rebuild with its cost in time on this machine before anything starts. */
export function RebuildDialog({ initial = 'significado', onClose, onConfirm }: Props) {
  const [kind, setKind] = useState<Kind>(initial)
  const cost = rebuildCost(kind)
  return (
    <ConfirmDialog
      title="Reconstruir um índice"
      confirmLabel={`Reconstruir ${kinds[kind].label.toLowerCase()} (${eta(cost.minutes).replace('cerca de ', '')})`}
      onConfirm={() => onConfirm(kind)}
      onClose={onClose}
    >
      <p>Refaz o índice escolhido em todas as conversas. Suas mensagens não mudam.</p>
      <fieldset className="prc-rebuild">
        <legend className="visually-hidden">Qual índice</legend>
        {KIND_ORDER.map((k) => {
          const c = rebuildCost(k)
          return (
            <label key={k} className={`prc-rebuild__opt ${kind === k ? 'is-on' : ''}`}>
              <input type="radio" name="prc-rebuild" checked={kind === k} onChange={() => setKind(k)} />
              <span className="prc-rebuild__name">{kinds[k].label}</span>
              <span className="prc-rebuild__cost rk-num">
                {plural(c.items, kinds[k].unit[0], kinds[k].unit[1])} · {eta(c.minutes)}
              </span>
            </label>
          )
        })}
      </fieldset>
      <p className="prc-rebuild__note">A versão atual vale até a nova ficar pronta</p>
    </ConfirmDialog>
  )
}
