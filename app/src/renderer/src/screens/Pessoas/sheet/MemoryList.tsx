import type { UiEvent } from '../../../../../shared/api.ts'
import { Orb } from '../../../components/Orb/Orb'
import { SignatureFill } from '../../../components/Orb/SignatureFill'
import { tone, type Family } from '../../../components/Orb/families'
import { formatDate } from '../../../lib/format'
import { navigate } from '../../../router/useHashRoute'
import { SheetSection } from './SheetSection'
import './MemoryList.css'

/** Moments from the timeline whose source messages this person wrote, newest first. */
export function MemoryList({ events, family }: { events: UiEvent[]; family: Family }) {
  return (
    <SheetSection title="Momentos juntos">
      <ul className="slist">
        {events.map((e) => (
          <li key={e.id}>
            <button type="button" className="memory" onClick={() => navigate(`/linha-do-tempo?evento=${e.id}`)}>
              <Orb size={40} glow={tone(family, 2)} interactive>
                <SignatureFill seed={e.id} family={family} kind="memory" />
              </Orb>
              <span className="memory__text">
                <span className="memory__title">{e.title}</span>
                <span className="memory__summary">{e.summary}</span>
              </span>
              <time className="memory__date" dateTime={e.date}>
                {formatDate(e.date)}
              </time>
            </button>
          </li>
        ))}
      </ul>
    </SheetSection>
  )
}
