import { useId, useState, type CSSProperties } from 'react'
import { MessageExcerpt } from '../../../components/MessageExcerpt/MessageExcerpt'
import { Icon } from '../../../components/Icon/Icon'
import { capital } from '../../Inicio/model'
import { plural } from '../../../lib/format'
import { factText } from '../../../lib/factText'
import type { ShownFact } from './facts'
import './EvidenceToggle.css'
import './FactRow.css'

const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' })

/**
 * One fact, as a point on the person's thread: the month it was said leads, the text follows, and the
 * whole row opens the messages it came from. The year is given by the list around it, and the
 * person's name by the sheet, so a fact opening with it reads without it.
 */
export function FactRow({ fact, color, person }: { fact: ShownFact; color: string; person?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <li className={`frow evidence ${open ? 'is-open' : ''}`} style={{ '--line-color': color } as CSSProperties}>
      <button type="button" className="frow__head sheet-row" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span className="frow__meta">
          {fact.at && <time dateTime={fact.at}>{capital(monthName.format(new Date(`${fact.at.slice(0, 10)}T12:00:00`)))}</time>}
          <span>{plural(fact.evidence.length, 'mensagem', 'mensagens')}</span>
          <Icon name="chevronDown" size={14} />
        </span>
        <span className="frow__text">{factText(fact.text, person)}</span>
      </button>
      <div className="evidence__body" id={id} inert={!open}>
        <div className="evidence__inner">{open && fact.evidence.map((m) => <MessageExcerpt key={m.id} message={m} />)}</div>
      </div>
    </li>
  )
}
