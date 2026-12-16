import { useState } from 'react'
import { data } from '../../../fixtures/index.ts'
import { Glyph } from '../kit/Glyph'
import { Segmented } from '../kit/Segmented'
import { SelectField } from '../kit/SelectField'
import { Group, Row } from '../parts/SettingsGroup'
import './ServerEngine.css'

type App = 'ollama' | 'lmstudio'
const defaults: Record<App, string> = { ollama: data.settings.engine.ollamaUrl, lmstudio: 'http://localhost:1234' }
// mock result of "Testar conexão"
const found = ['qwen2.5:7b-instruct', 'llama3.2:3b', 'gemma2:9b']

/** Ollama / LM Studio: an address, a connection test that says what it found, a model. */
export function ServerEngine({ onSaved }: { onSaved: (text: string) => void }) {
  const [app, setApp] = useState<App>('ollama')
  const [url, setUrl] = useState(defaults.ollama)
  const [test, setTest] = useState<'nunca' | 'testando' | 'ok'>('nunca')
  const [model, setModel] = useState(found[0])
  const local = /localhost|127\.0\.0\.1/.test(url)
  return (
    <Group title="Servidor de modelos">
      <Row label="Programa">
        <Segmented
          legend="Programa"
          hideLegend
          value={app}
          options={[
            { value: 'ollama', label: 'Ollama' },
            { value: 'lmstudio', label: 'LM Studio' },
          ]}
          onChange={(v) => {
            setApp(v)
            setUrl(defaults[v])
            setTest('nunca')
          }}
        />
      </Row>
      <Row label="Endereço" hint={local ? undefined : 'Outro computador: o texto vai pela sua rede, sem passar pela internet'}>
        <input
          className="rk-input aj-url"
          aria-label="Endereço do servidor"
          value={url}
          spellCheck={false}
          onChange={(e) => {
            setUrl(e.target.value)
            setTest('nunca')
          }}
        />
        <button
          type="button"
          className="btn"
          disabled={test === 'testando'}
          onClick={() => {
            setTest('testando')
            window.setTimeout(() => setTest('ok'), 700)
          }}
        >
          {test === 'testando' ? 'Testando…' : 'Testar conexão'}
        </button>
      </Row>
      {test === 'ok' && (
        <p className="aj-conn" role="status">
          <Glyph name="check" size={14} />
          Conectado, {found.length} modelos
        </p>
      )}
      <Row label="Modelo" hint={test === 'ok' ? undefined : 'Teste a conexão para ver os modelos'}>
        <SelectField
          label="Modelo do servidor"
          hideLabel
          className="aj-model"
          value={model}
          disabled={test !== 'ok'}
          options={found.map((m) => ({ value: m, label: m }))}
          onChange={(v) => {
            setModel(v)
            onSaved(`Usando ${v} no ${app === 'ollama' ? 'Ollama' : 'LM Studio'}`)
          }}
        />
      </Row>
    </Group>
  )
}
