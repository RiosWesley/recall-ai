import { useState } from 'react'
import { personById } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { plural } from '../../../lib/format'
import { matches, newcomers } from '../scenario'
import { goStep } from '../steps'
import { MatchRow, type Answer } from './MatchRow'
import { StepActions, StepHead } from './StepHead'
import './PeopleStep.css'

/**
 * d. Who in the new conversation is already known. Same number is offered as
 * "same person" but still shown; a similar name alone is only ever a question.
 */
export function PeopleStep() {
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(matches.map((m) => [m.personId, m.kind === 'mesmo-numero' ? 'mesma' : undefined])),
  )
  const confirmed = Object.values(answers).filter((a) => a === 'mesma').length
  return (
    <div>
      <StepHead title="Quem você já conhece" />

      <ul className="imp-people">
        {matches.map((m) => (
          <MatchRow key={m.personId} match={m} answer={answers[m.personId]} onAnswer={(a) => setAnswers((all) => ({ ...all, [m.personId]: a }))} />
        ))}
      </ul>

      {newcomers.length > 0 && (
        <section className="imp-people__new" aria-labelledby="imp-new-title">
          <h3 id="imp-new-title" className="t-label">
            Novas no Recall
          </h3>
          <ul>
            {newcomers.map((id) => (
              <li key={id}>
                <PersonOrb personId={id} size={32} />
                <span>{personById.get(id)!.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <StepActions>
        <button type="button" className="btn btn--primary" onClick={() => goStep('guardando')}>
          Guardar {confirmed > 0 ? `e juntar ${plural(confirmed, 'pessoa', 'pessoas')}` : 'a conversa'}
        </button>
        <button type="button" className="btn" onClick={() => goStep('detectado')}>
          Voltar
        </button>
      </StepActions>
    </div>
  )
}
