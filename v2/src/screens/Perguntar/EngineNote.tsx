import { data } from '../../fixtures/index.ts'
import { Icon } from '../../components/Icon/Icon'
import './EngineNote.css'

const { engine } = data.settings
const where = engine.kind === 'local' ? 'neste computador' : engine.kind === 'ollama' ? `no Ollama em ${engine.ollamaUrl}` : `pela API ${engine.apiProvider}`

/** Which model wrote the answer and where it ran; the model name opens its settings. */
export function EngineNote() {
  return (
    <p className="enote">
      <Icon name="lock" size={14} />
      <span>
        <a href="#/ajustes">{engine.model}</a> {where}
      </span>
    </p>
  )
}
