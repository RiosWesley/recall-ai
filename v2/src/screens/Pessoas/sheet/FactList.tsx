import type { PersonFact } from '../../../fixtures/index.ts'
import { EvidenceToggle } from './EvidenceToggle'
import { SheetSection } from './SheetSection'
import './FactList.css'

/** Facts about a person, each one opening onto the messages that back it. */
export function FactList({ facts, color }: { facts: PersonFact[]; color: string }) {
  return (
    <SheetSection title="Fatos">
      <ul className="slist">
        {facts.map((f) => (
          <li key={f.id}>
            <EvidenceToggle messageIds={f.evidenceMessageIds} color={color}>
              <p className="fact__text">{f.text}</p>
            </EvidenceToggle>
          </li>
        ))}
      </ul>
    </SheetSection>
  )
}
