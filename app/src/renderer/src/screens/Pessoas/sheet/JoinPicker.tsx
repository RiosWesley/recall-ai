import { useId, useState } from 'react'
import type { UiPerson } from '../../../../../shared/api.ts'
import { chatsOf } from '../names'
import './JoinPicker.css'

interface Props {
  person: UiPerson
  /** everyone it could be joined with */
  people: UiPerson[]
  onJoin: (other: UiPerson) => void
}

/** For what no suggestion catches ("Mãe" and "Helena Duarte"): pick the other person by name. */
export function JoinPicker({ person, people, onJoin }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const list = useId()
  const others = people.filter((p) => p.id !== person.id && !p.isSelf)
  const label = (p: UiPerson) => `${p.name} (${chatsOf(p)})`
  const chosen = others.find((p) => label(p) === text)

  if (!open) {
    return (
      <button type="button" className="joinpick__open btn" onClick={() => setOpen(true)}>
        Juntar com outra pessoa
      </button>
    )
  }
  return (
    <form
      className="joinpick sheet-card"
      onSubmit={(e) => {
        e.preventDefault()
        if (chosen) onJoin(chosen)
      }}
    >
      <label className="visually-hidden" htmlFor={`${list}-in`}>
        Mesma pessoa que
      </label>
      <input id={`${list}-in`} className="joinpick__input" list={list} value={text} onChange={(e) => setText(e.target.value)} placeholder="Nome" autoFocus />
      <datalist id={list}>
        {others.map((p) => (
          <option key={p.id} value={label(p)} />
        ))}
      </datalist>
      <div className="joinpick__actions">
        <button type="submit" className="btn btn--primary" disabled={!chosen}>
          Juntar
        </button>
        <button type="button" className="btn" onClick={() => (setOpen(false), setText(''))}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
