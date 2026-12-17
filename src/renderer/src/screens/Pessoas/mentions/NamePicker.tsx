import { useId, useState } from 'react'
import '../sheet/JoinPicker.css'

interface Props {
  openLabel: string
  /** what the field asks for, read by screen readers */
  label: string
  submitLabel: string
  options: { id: string; label: string }[]
  onPick: (id: string) => void
}

/** A quiet button that opens into a name field with suggestions; the same shape as "Juntar com outra pessoa". */
export function NamePicker({ openLabel, label, submitLabel, options, onPick }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const list = useId()
  const chosen = options.find((o) => o.label === text)
  if (!options.length) return null
  if (!open) {
    return (
      <button type="button" className="joinpick__open btn" onClick={() => setOpen(true)}>
        {openLabel}
      </button>
    )
  }
  return (
    <form
      className="joinpick sheet-card"
      onSubmit={(e) => {
        e.preventDefault()
        if (chosen) (onPick(chosen.id), setOpen(false), setText(''))
      }}
    >
      <label className="visually-hidden" htmlFor={`${list}-in`}>
        {label}
      </label>
      <input id={`${list}-in`} className="joinpick__input" list={list} value={text} onChange={(e) => setText(e.target.value)} placeholder="Nome" autoFocus />
      <datalist id={list}>
        {options.map((o) => (
          <option key={o.id} value={o.label} />
        ))}
      </datalist>
      <div className="joinpick__actions">
        <button type="submit" className="btn btn--primary" disabled={!chosen}>
          {submitLabel}
        </button>
        <button type="button" className="btn" onClick={() => (setOpen(false), setText(''))}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
