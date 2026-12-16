import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { messageById } from '../../../fixtures/index.ts'
import { MessageExcerpt } from '../../../components/MessageExcerpt/MessageExcerpt'
import { Icon } from '../../../components/Icon/Icon'
import { plural } from '../../../lib/format'
import './EvidenceToggle.css'

interface Props {
  messageIds: string[]
  /** family tone the liquid evidence line takes */
  color: string
  children?: ReactNode
}

/** "N mensagens" toggle that pours the original messages out under a claim. */
export function EvidenceToggle({ messageIds, color, children }: Props) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className={`evidence ${open ? 'is-open' : ''}`} style={{ '--line-color': color } as CSSProperties}>
      <div className="evidence__head">
        {children}
        <button type="button" className="evidence__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {plural(messageIds.length, 'mensagem', 'mensagens')}
          <Icon name="chevronDown" size={14} />
        </button>
      </div>
      <div className="evidence__body" id={id} inert={!open}>
        <div className="evidence__inner">
          {messageIds.map((m) => <MessageExcerpt key={m} message={messageById.get(m)!} />)}
        </div>
      </div>
    </div>
  )
}
