import { useState } from 'react'
import { data } from '../../../fixtures/index.ts'
import { Switch } from '../../Ajustes/kit/Switch'
import { SelectField } from '../../Ajustes/kit/SelectField'
import { SavedNote, useSaved } from '../../Ajustes/kit/SavedNote'
import './WhenToWork.css'

/** When the queue may use the machine. Applies at once, with a quiet note. */
export function WhenToWork() {
  const [yieldToUser, setYield] = useState(data.settings.processing.runWhenIdle)
  const [cap, setCap] = useState(String(data.settings.processing.maxCpuPercent))
  const [note, flash] = useSaved()
  return (
    <section className="prc-when" aria-labelledby="prc-when-title">
      <div className="prc-when__head">
        <h2 id="prc-when-title" className="t-label">
          Quando trabalhar
        </h2>
        <SavedNote note={note} />
      </div>
      <Switch
        label="Ceder quando você usa o computador"
        checked={yieldToUser}
        onChange={(v) => {
          setYield(v)
          flash(v ? 'Vai ceder quando você estiver usando' : 'Vai usar o limite o tempo todo')
        }}
      />
      <SelectField
        label="Limite do processador enquanto você usa"
        value={cap}
        disabled={!yieldToUser}
        options={['30', '60', '90'].map((v) => ({ value: v, label: `Até ${v}%` }))}
        onChange={(v) => {
          setCap(v)
          flash(`Limite em ${v}%`)
        }}
      />
    </section>
  )
}
