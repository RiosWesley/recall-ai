import type { Message } from '../../../data/directory'
import type { UiPersonDetail } from '../../../../../shared/api.ts'
import { EvidenceToggle } from './EvidenceToggle'
import { SheetSection } from './SheetSection'
import './FactList.css'

interface Props {
  facts: UiPersonDetail['facts']
  messages: Map<string, Message>
  color: string
}

/** Stored facts about a person, each opening onto the messages it came from. No evidence, no fact. */
export function FactList({ facts, messages, color }: Props) {
  const shown = facts.map((f) => ({ ...f, evidence: f.messageIds.flatMap((id) => messages.get(id) ?? []) })).filter((f) => f.evidence.length)
  if (!shown.length) return null
  return (
    <SheetSection title="Fatos">
      <ul className="slist">
        {shown.map((f) => (
          <li key={f.id}>
            <EvidenceToggle messages={f.evidence} color={color}>
              <p className="fact__text">{f.text}</p>
            </EvidenceToggle>
          </li>
        ))}
      </ul>
    </SheetSection>
  )
}
