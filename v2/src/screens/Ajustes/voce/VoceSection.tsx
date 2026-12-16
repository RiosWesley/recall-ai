import { useRef, useState } from 'react'
import { data, personById, USER_ID } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { Orb } from '../../../components/Orb/Orb'
import { SelectField } from '../kit/SelectField'
import { useSaved } from '../kit/SavedNote'
import { Group, Row, SectionHead } from '../parts/SettingsGroup'
import './VoceSection.css'

/** #/ajustes/voce: your name, the photo inside your orb, and which participant is you per conversation. */
export function VoceSection() {
  const me = personById.get(USER_ID)!
  const [name, setName] = useState(me.name)
  const [photo, setPhoto] = useState<string>()
  const [mine, setMine] = useState<Record<string, string>>(() => Object.fromEntries(data.chats.map((c) => [c.id, USER_ID])))
  const file = useRef<HTMLInputElement>(null)
  const [note, flash] = useSaved()
  return (
    <>
      <SectionHead title="Você" note={note} />

      <Group>
        <div className="aj-me">
          <span className="aj-me__orb">
            {photo ? (
              <Orb size={96} glow="var(--fam-champagne-2)">
                <img src={photo} alt="" />
              </Orb>
            ) : (
              <PersonOrb personId={USER_ID} size={96} />
            )}
          </span>
          <div className="aj-me__fields">
            <label className="aj-me__name">
              <span className="t-label">Seu nome</span>
              <input
                className="rk-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => name.trim() && name !== me.name && flash('Nome salvo')}
              />
            </label>
            <div className="aj-me__photo">
              <button type="button" className="btn" onClick={() => file.current?.click()}>
                Escolher foto
              </button>
              {photo && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setPhoto(undefined)
                    flash('Voltou para a assinatura gerada')
                  }}
                >
                  Usar a assinatura gerada
                </button>
              )}
              <input
                ref={file}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) {
                    setPhoto(URL.createObjectURL(f))
                    flash('Foto salva')
                  }
                }}
              />
            </div>
          </div>
        </div>
      </Group>

      <Group title="Você em cada conversa">
        {data.chats.map((c) => (
          <Row key={c.id} label={c.name}>
            <SelectField
              label={`Quem é você em ${c.name}`}
              hideLabel
              className="aj-me__select"
              value={mine[c.id]}
              options={c.memberIds.map((id) => ({ value: id, label: personById.get(id)!.name }))}
              onChange={(v) => {
                setMine((m) => ({ ...m, [c.id]: v }))
                flash(`Em ${c.name}, você agora é ${personById.get(v)!.name}`)
              }}
            />
          </Row>
        ))}
      </Group>
    </>
  )
}
