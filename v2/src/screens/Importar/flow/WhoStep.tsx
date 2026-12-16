import { useState } from 'react'
import { personById, USER_ID } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { firstName } from '../../../lib/format'
import { focus } from '../scenario'
import { goStep } from '../steps'
import { StepActions, StepHead } from './StepHead'
import './WhoStep.css'

/**
 * c. First import only. The export names everyone, including the person who
 * exported it, so the user says which participant they are. A real radio group.
 */
export function WhoStep() {
  const [me, setMe] = useState<string>(USER_ID)
  const suggested = personById.get(USER_ID)!
  return (
    <div>
      <StepHead title="Qual destas pessoas é você?" />
      <fieldset className="imp-who">
        <legend className="visually-hidden">Participantes de {focus.name}</legend>
        {focus.memberIds.map((id) => {
          const p = personById.get(id)!
          const on = me === id
          return (
            <label key={id} className={`imp-who__opt ${on ? 'is-on' : ''}`}>
              <input type="radio" name="imp-who" value={id} checked={on} onChange={() => setMe(id)} />
              <span className="imp-who__orb">
                <PersonOrb personId={id} size={64} interactive lens={on} />
              </span>
              <span className="imp-who__name">{p.name}</span>
              <span className="imp-who__phone rk-num">{p.phone}</span>
            </label>
          )
        })}
      </fieldset>
      <p className="imp-who__why">Marcamos {firstName(suggested.name)} pelos avisos “Você criou o grupo” do arquivo</p>
      <StepActions>
        <button type="button" className="btn btn--primary" onClick={() => goStep('pessoas')}>
          Sou {firstName(personById.get(me)!.name)}
        </button>
        <button type="button" className="btn" onClick={() => goStep('detectado')}>
          Voltar
        </button>
      </StepActions>
    </div>
  )
}
