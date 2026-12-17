import { useMemo } from 'react'
import type { UiMentioned, UiMentionReview, UiMessage, UiPerson } from '../../../../../shared/api.ts'
import { useIpc } from '../../../data/useIpc'
import { plural } from '../../../lib/format'
import { SheetSection } from '../sheet/SheetSection'
import type { Actions } from '../actions'
import { MentionCard } from './MentionCard'
import { NamePicker } from './NamePicker'
import { mentionPlace } from './text'
import './PersonMentions.css'

export interface PersonMentionData {
  review: UiMentionReview
  messages: Map<string, UiMessage>
}

/** The mentions that may be this person and the ones that count as them now. */
export function usePersonMentions(personId: string): PersonMentionData | null {
  const q = useIpc('mentions:list', [personId], ['data:changed'])
  const messages = useMemo(() => new Map(q.data?.messages.map((m) => [m.id, m])), [q.data])
  return q.data ? { review: q.data, messages } : null
}

interface Props {
  person: UiPerson
  data: PersonMentionData | null
  people: Map<string, UiPerson>
  actions: Actions
}

/** Near the top of a sheet, with the joins: names said elsewhere that may be this person, asked here too. */
export function MentionQuestions({ person, data, people, actions }: Props) {
  const questions = data?.review.questions ?? []
  if (!questions.length) return null
  const first = person.name.split(' ')[0]
  return (
    <SheetSection title={questions.length === 1 ? `Pode ser ${first}` : `${questions.length} citações podem ser ${first}`}>
      {questions.map((x, i) => (
        <MentionCard key={`${x.chatId}|${x.nameKey}`} q={x} messages={data!.messages} people={people} lead={i === 0} onAnswer={(choice) => actions.answer(x, choice, person.id)} />
      ))}
    </SheetSection>
  )
}

/** Near the foot of a sheet: what other chats say about this person by name, each with its way back, and linking one by hand. */
export function MentionLinks({ person, data, mentioned, actions }: Omit<Props, 'people'> & { mentioned: UiMentioned[] }) {
  const links = data?.review.links ?? []
  if (!data || (!links.length && !mentioned.length)) return null
  const first = person.name.split(' ')[0]
  return (
    <SheetSection title="Como aparece em outras conversas">
      {links.length > 0 && (
        <ul className="slist slist--links sheet-card">
          {links.map((l) => (
            <li key={`${l.chatId}|${l.nameKey}`} className="pmention">
              <span className="pmention__text">
                <strong>{l.name}</strong>, {mentionPlace(l.chatId)}
                <span className="pmention__meta">
                  {plural(l.facts, 'fato', 'fatos')}, {l.how === 'decidida' ? 'você confirmou' : 'ligado pelo nome'}
                </span>
              </span>
              <button type="button" className="spill" onClick={() => actions.unlink(l, person)}>
                Não é {first}
              </button>
            </li>
          ))}
        </ul>
      )}
      <NamePicker
        openLabel="Ligar um nome citado"
        label={`Nome citado que é ${first}`}
        submitLabel="Ligar"
        options={mentioned.map((m) => ({ id: m.id, label: `${m.name} (${plural(m.facts, 'fato', 'fatos')})` }))}
        onPick={(id) => {
          const m = mentioned.find((x) => x.id === id)
          if (m) actions.linkName(m, person)
        }}
      />
    </SheetSection>
  )
}
