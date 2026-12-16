import { useId } from 'react'
import './UnreadLines.css'

interface Props {
  lines: { n: number; text: string }[]
  open: boolean
}

/** The raw lines the parser could not understand, with their line numbers in the file. */
export function UnreadLines({ lines, open }: Props) {
  const id = useId()
  return (
    <div className={`imp-lines ${open ? 'is-open' : ''}`} id={id} inert={!open}>
      <div className="imp-lines__inner">
        <ol className="imp-lines__list" aria-label="Linhas não entendidas">
          {lines.map((l) => (
            <li key={l.n}>
              <span className="imp-lines__n rk-num">linha {l.n}</span>
              <span className="imp-lines__text">{l.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
