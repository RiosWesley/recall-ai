import { useState } from 'react'
import { SelectField } from '../kit/SelectField'
import { Switch } from '../kit/Switch'
import { Group, Row } from '../parts/SettingsGroup'
import { CloudDisclosure } from './CloudDisclosure'
import './CloudEngine.css'

const providers = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'google', label: 'Google' },
  { value: 'openrouter', label: 'OpenRouter' },
]

/**
 * Cloud with the user's own key. The one engine setting that does not apply on
 * its own: nothing is sent until the key is pasted and "Ativar" is pressed.
 */
export function CloudEngine({ onSaved }: { onSaved: (text: string) => void }) {
  const [provider, setProvider] = useState('openai')
  const [key, setKey] = useState('')
  const [enrich, setEnrich] = useState(false)
  const [active, setActive] = useState(false)
  const name = providers.find((p) => p.value === provider)!.label
  return (
    <>
      <CloudDisclosure provider={name} enrich={enrich} />
      <Group title="Provedor e chave">
        <Row label="Provedor" hint="Cobrado na sua conta do provedor">
          <SelectField
            label="Provedor"
            hideLabel
            className="aj-provider"
            value={provider}
            options={providers}
            onChange={(v) => {
              setProvider(v)
              setActive(false)
            }}
          />
        </Row>
        <Row label="Chave de API" hint="Guardada no Gerenciador de Credenciais do Windows">
          <input
            className="rk-input aj-key"
            type="password"
            aria-label={`Chave de API da ${name}`}
            placeholder="Cole a chave aqui"
            autoComplete="off"
            value={key}
            onChange={(e) => {
              setKey(e.target.value)
              setActive(false)
            }}
          />
        </Row>
        <Row label="Usar a nuvem também para resumos, fatos e eventos">
          <Switch label="Usar a nuvem também para resumos, fatos e eventos" hideText checked={enrich} onChange={(v) => setEnrich(v)} />
        </Row>
      </Group>
      <div className="aj-cloud__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!key.trim() || active}
          onClick={() => {
            setActive(true)
            onSaved(`Nuvem ativada com ${name}`)
          }}
        >
          {active ? `Ativo com ${name}` : `Ativar com ${name}`}
        </button>
      </div>
    </>
  )
}
