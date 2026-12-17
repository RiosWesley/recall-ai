import { useState } from 'react'
import type { Message } from '../../../data/directory'
import type { UiFact } from '../../../../../shared/api.ts'
import { formatMonth, plural } from '../../../lib/format'
import { EvidenceToggle } from './EvidenceToggle'
import { SheetSection } from './SheetSection'
import { arrange, categoryLabel, withEvidence, type ShownFact } from './facts'
import './FactList.css'

interface Props {
  facts: UiFact[]
  messages: Map<string, Message>
  color: string
}

/** How many facts of one subject show before "mais". */
const FOLD = 4

function Fact({ fact, color }: { fact: ShownFact; color: string }) {
  return (
    <li>
      <EvidenceToggle
        messages={fact.evidence}
        color={color}
        meta={
          fact.at && (
            <time className="fact__when" dateTime={fact.at}>
              {formatMonth(fact.at)}
            </time>
          )
        }
      >
        <p className="fact__text">{fact.text}</p>
      </EvidenceToggle>
    </li>
  )
}

function Group({ title, facts, color }: { title: string; facts: ShownFact[]; color: string }) {
  const [all, setAll] = useState(false)
  const shown = all ? facts : facts.slice(0, FOLD)
  return (
    <div className="fgroup sheet-card">
      <div className="fgroup__head">
        <h4 className="fgroup__title">{title}</h4>
        <span className="fgroup__count" aria-hidden>
          {facts.length}
        </span>
      </div>
      <ul className="slist">
        {shown.map((f) => (
          <Fact key={f.id} fact={f} color={color} />
        ))}
      </ul>
      {facts.length > FOLD && (
        <button type="button" className="fgroup__more spill" aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? 'Menos' : `Mais ${facts.length - FOLD}`}
        </button>
      )}
    </div>
  )
}

/**
 * Stored facts about a person, each with the month it was said and the messages it came from.
 * What still holds is grouped by subject; what a later fact replaced waits under "Antes".
 */
export function FactList({ facts, messages, color }: Props) {
  const [pastOpen, setPastOpen] = useState(false)
  const { groups, past } = arrange(withEvidence(facts, messages))
  if (!groups.length && !past.length) return null
  return (
    <SheetSection title="Fatos">
      <div className="facts">
        {groups.map(([category, list]) => (
          <Group key={category} title={categoryLabel(category)} facts={list} color={color} />
        ))}
        {past.length > 0 && (
          <button type="button" className="facts__past spill" aria-expanded={pastOpen} onClick={() => setPastOpen((o) => !o)}>
            {pastOpen ? 'Ocultar o que mudou' : `Antes: ${plural(past.length, 'fato que mudou', 'fatos que mudaram')}`}
          </button>
        )}
        {past.length > 0 && pastOpen && (
          <div className="fgroup fgroup--past sheet-card">
            <ul className="slist">
              {past.map((f) => (
                <Fact key={f.id} fact={f} color={color} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </SheetSection>
  )
}
