import { Icon } from '../../components/Icon/Icon'
import { useIpc } from '../../data/useIpc'
import './EngineNote.css'

/** Which model wrote the answer and where it ran; the model name opens its settings. */
export function EngineNote() {
  const engine = useIpc('engine:status', []).data
  if (!engine) return null
  return (
    <p className="enote">
      <Icon name="lock" size={14} />
      <span>
        <a href="#/ajustes">{engine.models.answer}</a> pela API do Gemini
      </span>
    </p>
  )
}
