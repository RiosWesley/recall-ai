import { useState } from 'react'
import type { Message } from '../../../data/directory'
import type { UiFact } from '../../../../../shared/api.ts'
import { Chip } from '../../../components/Chip/Chip'
import { FactRow } from './FactRow'
import { SheetSection } from './SheetSection'
import { arrange, byYear, categoryLabel, withEvidence, type ShownFact } from './facts'
import './FactList.css'

interface Props {
  facts: UiFact[]
  messages: Map<string, Message>
  color: string
  /** whose sheet this is: facts open with this name, which the sheet already shows */
  person?: string
}

/** How many facts of one subject show before "mais". */
const FOLD = 6
/** the key of the tab holding what a later fact replaced */
const PAST = 'antes'

/** The facts of one subject, newest first, with the year marked where it changes. */
function Facts({ facts, color, person }: { facts: ShownFact[]; color: string; person?: string }) {
  const [all, setAll] = useState(false)
  const shown = all ? facts : facts.slice(0, FOLD)
  return (
    <div className="facts__card sheet-card">
      {byYear(shown).map(([year, list]) => (
        <section key={year} className="facts__year" aria-label={year || 'Sem data'}>
          {year && <h4 className="facts__year-label">{year}</h4>}
          <ul className="facts__rows">
            {list.map((f) => (
              <FactRow key={f.id} fact={f} color={color} person={person} />
            ))}
          </ul>
        </section>
      ))}
      {facts.length > FOLD && (
        <button type="button" className="facts__more spill" aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? 'Mostrar menos' : `Mais ${facts.length - FOLD}`}
        </button>
      )}
    </div>
  )
}

/**
 * Stored facts about a person. One subject shows at a time, picked from a row of chips, so the sheet
 * never becomes a wall of text; what a later fact replaced waits under the last chip, "Antes".
 */
export function FactList({ facts, messages, color, person }: Props) {
  const { groups, past } = arrange(withEvidence(facts, messages))
  const tabs: [string, ShownFact[]][] = past.length ? [...groups, [PAST, past]] : groups
  const [picked, setPicked] = useState<string>()
  if (!tabs.length) return null
  const [category, list] = tabs.find(([c]) => c === picked) ?? tabs[0]
  return (
    <SheetSection title="Fatos">
      <div className="facts">
        {tabs.length > 1 && (
          <div className="facts__tabs" role="group" aria-label="Assunto">
            {tabs.map(([c, l]) => (
              <Chip key={c} selected={c === category} count={l.length} onClick={() => setPicked(c)}>
                {c === PAST ? 'Antes' : categoryLabel(c)}
              </Chip>
            ))}
          </div>
        )}
        {category === PAST && <p className="facts__note">O que um fato mais recente substituiu.</p>}
        <Facts key={category} facts={list} color={color} person={person} />
      </div>
    </SheetSection>
  )
}
