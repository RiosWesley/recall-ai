import type { ReactNode } from 'react'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { Chip } from '../../../components/Chip/Chip'
import { ParticipantStack } from '../../Conversas/ParticipantStack'
import { chatById, today } from '../../../data/directory'
import { formatDate } from '../../../lib/format'
import { since, until } from '../../Inicio/model'
import type { AskSuggestions } from '../suggestions'
import './SuggestionGroups.css'

type Ask = (question: string) => void

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="asugg__group" aria-label={title}>
      <h2 className="t-label">{title}</h2>
      <ul className="asugg__list">{children}</ul>
    </section>
  )
}

/** One question as a lit row: what it is about on the left, the question itself. */
function AskRow({ lead, question, onAsk }: { lead: ReactNode; question: string; onAsk: Ask }) {
  return (
    <li>
      <button type="button" className="asugg__row" onClick={() => onAsk(question)}>
        <span className="asugg__lead">{lead}</span>
        <span className="asugg__q">{question}</span>
      </button>
    </li>
  )
}

const shortDate = (date: string) => formatDate(date).replace(/ \d{4}$/, '')

/** Starting points from what is stored, grouped by what they are about: people, moments, groups. */
export function SuggestionGroups({ suggestions, onAsk }: { suggestions: AskSuggestions; onAsk: Ask }) {
  const { people, moments, groups } = suggestions
  return (
    <div className="asugg">
      {people.length > 0 && (
        <Group title="Sobre pessoas">
          {people.map((p) => (
            <li key={p.personId} className="asugg__person">
              <PersonOrb personId={p.personId} size={40} />
              <span className="asugg__who">
                <span className="asugg__name">{p.name}</span>
                <span className="asugg__chips">
                  {p.asks.map((a) => (
                    <Chip key={a.label} title={a.question} onClick={() => onAsk(a.question)}>
                      {a.label}
                    </Chip>
                  ))}
                </span>
              </span>
            </li>
          ))}
        </Group>
      )}
      {moments.length > 0 && (
        <Group title="Sobre momentos">
          {moments.map((m) => (
            <AskRow
              key={m.id}
              onAsk={onAsk}
              question={m.question}
              lead={
                <span className="asugg__date">
                  <strong>{shortDate(m.date)}</strong>
                  {m.upcoming ? until(m.date, today) : since(m.date, today)}
                </span>
              }
            />
          ))}
        </Group>
      )}
      {groups.length > 0 && (
        <Group title="Sobre grupos">
          {groups.map((g) => (
            <AskRow
              key={g.chatId}
              onAsk={onAsk}
              question={g.question}
              lead={<ParticipantStack ids={chatById.get(g.chatId)?.participants.filter((p) => !p.isSelf).map((p) => p.id) ?? []} size={24} max={3} />}
            />
          ))}
        </Group>
      )}
    </div>
  )
}
