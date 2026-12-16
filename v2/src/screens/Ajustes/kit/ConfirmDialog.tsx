import { useEffect, useRef, type ReactNode } from 'react'
import './ConfirmDialog.css'

interface Props {
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  /** fires on Esc, Cancel or after confirming */
  onClose: () => void
  danger?: boolean
  confirmDisabled?: boolean
}

/**
 * Native modal <dialog>: focus trap, Esc and backdrop come from the platform.
 * Mount it to open it; the caller decides (usually from the URL) when it exists.
 */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel = 'Cancelar', onConfirm, onClose, danger, confirmDisabled }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    // the platform focuses the first control; a field marked data-autofocus wins
    d?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [])
  return (
    <dialog ref={ref} className={`rk-dialog ${danger ? 'rk-dialog--danger' : ''}`} aria-labelledby="rk-dialog-title" onClose={onClose}>
      <form
        method="dialog"
        className="rk-dialog__form"
        onSubmit={(e) => {
          e.preventDefault()
          onConfirm()
          ref.current?.close()
        }}
      >
        <h2 id="rk-dialog-title" className="rk-dialog__title">
          {title}
        </h2>
        <div className="rk-dialog__body">{children}</div>
        <div className="rk-dialog__actions">
          <button type="button" className="btn" onClick={() => ref.current?.close()}>
            {cancelLabel}
          </button>
          <button type="submit" className={`btn btn--primary ${danger ? 'rk-dialog__danger' : ''}`} disabled={confirmDisabled}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
