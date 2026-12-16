import { plural } from '../../../lib/format'
import { StepActions, StepHead } from './StepHead'
import { readable, type Item } from './model'
import './WhoStep.css'

/**
 * The export names everyone, including whoever exported it, so the user says which
 * participant they are, per file. Nothing is guessed silently: a suggestion comes only
 * from a name already confirmed as "you" in another conversation.
 */
export function WhoStep({ items, onSelf, onNext, onBack }: { items: Item[]; onSelf: (path: string, self: string | null) => void; onNext: () => void; onBack: () => void }) {
  const files = readable(items)
  const answered = files.every((f) => f.self !== undefined)
  return (
    <div>
      <StepHead title="Qual destas pessoas é você?" />
      {files.map((f) => {
        const p = f.preview!
        return (
          <fieldset key={f.path} className="imp-who imp-who--list">
            <legend className="imp-who__legend">{p.chatName}</legend>
            {p.participants.map((x) => (
              <label key={x.name} className={`imp-who__row ${f.self === x.name ? 'is-on' : ''}`}>
                <input type="radio" name={`who-${f.path}`} checked={f.self === x.name} onChange={() => onSelf(f.path, x.name)} />
                <span className="imp-who__name">{x.name}</span>
                <span className="imp-who__count rk-num">{plural(x.messages, 'mensagem', 'mensagens')}</span>
              </label>
            ))}
            <label className={`imp-who__row ${f.self === null ? 'is-on' : ''}`}>
              <input type="radio" name={`who-${f.path}`} checked={f.self === null} onChange={() => onSelf(f.path, null)} />
              <span className="imp-who__name">Nenhuma destas</span>
            </label>
            {p.selfSuggestion && <p className="imp-who__why">Marcamos {p.selfSuggestion} porque você já se identificou com esse nome em outra conversa</p>}
          </fieldset>
        )
      })}
      <StepActions>
        <button type="button" className="btn btn--primary" disabled={!answered} onClick={onNext}>
          Guardar
        </button>
        <button type="button" className="btn" onClick={onBack}>
          Voltar
        </button>
      </StepActions>
    </div>
  )
}
