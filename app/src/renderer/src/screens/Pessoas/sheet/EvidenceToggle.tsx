import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import type { Message } from '../../../data/directory'
import { MessageExcerpt } from '../../../components/MessageExcerpt/MessageExcerpt'
import { Icon } from '../../../components/Icon/Icon'
import { plural } from '../../../lib/format'
import './EvidenceToggle.css'

interface Props {
  /** the source messages, in order */
  messages: Message[]
  /** family tone the liquid evidence line takes */
  color: string
  children?: ReactNode
}

/** "N mensagens" toggle that pours the original messages out under a claim. */
export function EvidenceToggle({ messages, color, children }: Props) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className={`evidence ${open ? 'is-open' : ''}`} style={{ '--line-color': color } as CSSProperties}>
      <div className="evidence__head">
        {children}
        <button type="button" className="evidence__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {plural(messages.length, 'mensagem', 'mensagens')}
          <Icon name="chevronDown" size={14} />
        </button>
      </div>
      <div className="evidence__body" id={id} inert={!open}>
        <div className="evidence__inner">
          {messages.map((m) => <MessageExcerpt key={m.id} message={m} />)}
        </div>
      </div>
    </div>
  )
}
