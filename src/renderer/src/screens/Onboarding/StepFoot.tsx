import type { ReactNode } from 'react'

interface Props {
  onBack?: () => void
  onNext: () => void
  nextLabel: string
  /** the next button is the screen's main action (ink); false when the step has its own */
  primary?: boolean
  busy?: boolean
  /** a line beside the buttons: what happens next */
  note?: ReactNode
}

/** Back and forward at the end of every step, in the same place, so the keyboard path is always Tab to them. */
export function StepFoot({ onBack, onNext, nextLabel, primary = true, busy, note }: Props) {
  return (
    <div className="ob-foot">
      {onBack ? (
        <button type="button" className="btn" onClick={onBack} disabled={busy}>
          Voltar
        </button>
      ) : (
        <span />
      )}
      {note && <p className="ob-foot__note">{note}</p>}
      <button type="button" className={`btn ${primary ? 'btn--primary' : ''}`} onClick={onNext} disabled={busy}>
        {nextLabel}
      </button>
    </div>
  )
}
