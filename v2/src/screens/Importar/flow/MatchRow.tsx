import { data, messageById, personById } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { MessageExcerpt } from '../../../components/MessageExcerpt/MessageExcerpt'
import { firstName, plural } from '../../../lib/format'
import { Segmented } from '../../Ajustes/kit/Segmented'
import { focus, type Match } from '../scenario'
import './MatchRow.css'

export type Answer = 'mesma' | 'diferente' | undefined

interface Props {
  match: Match
  answer: Answer
  onAnswer: (a: Answer) => void
}

/** d. One "is this the same person?" suggestion. Bridged orbs, dashed until confirmed. */
export function MatchRow({ match, answer, onAnswer }: Props) {
  const here = personById.get(match.personId)!
  const there = personById.get(match.existingId)!
  const evidence = match.mergeId ? data.merges.find((m) => m.id === match.mergeId)!.evidenceMessageIds : []
  return (
    <li className={`imp-match is-${answer ?? 'open'} ${match.kind === 'talvez' ? 'imp-match--maybe' : ''}`}>
      <div className="imp-match__pair" aria-hidden>
        <PersonOrb personId={here.id} size={44} />
        <svg className="imp-match__bridge" viewBox="0 0 28 44">
          <path d="M0 15 Q14 22 28 15 L28 29 Q14 22 0 29 Z" />
        </svg>
        <PersonOrb personId={there.id} size={44} />
      </div>
      <div className="imp-match__text">
        <p className="imp-match__title">
          {here.id === there.id ? (
            <strong>{here.name}</strong>
          ) : (
            <>
              <strong>{here.name}</strong> pode ser {there.name}
            </>
          )}
        </p>
        <p className="imp-match__where">{match.detail}</p>
        {evidence.length > 0 && (
          <details className="imp-match__ev">
            <summary className="rk-link">Ver {plural(evidence.length, 'mensagem', 'mensagens')}</summary>
            <div className="imp-match__evlist">
              {evidence.map((id) => (
                <MessageExcerpt key={id} message={messageById.get(id)!} />
              ))}
            </div>
          </details>
        )}
      </div>
      <div className="imp-match__choice">
        <Segmented
          legend={`${here.name} em ${focus.name}`}
          hideLegend
          value={answer}
          onChange={onAnswer}
          options={[
            { value: 'mesma', label: here.id === there.id ? 'É a mesma pessoa' : `É ${firstName(there.name)}` },
            { value: 'diferente', label: 'Outra pessoa' },
          ]}
        />
      </div>
    </li>
  )
}
