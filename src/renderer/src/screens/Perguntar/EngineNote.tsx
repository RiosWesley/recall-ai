import { Icon } from '../../components/Icon/Icon'
import { useIpc } from '../../data/useIpc'
import './EngineNote.css'

/** Which model wrote the answer and where it ran; the model name opens its settings. */
export function EngineNote() {
  const engine = useIpc('engine:status', [], ['engine:changed']).data
  if (!engine) return null
  const answer = engine.routes.find((r) => r.work === 'resposta')
  return (
    <p className="enote">
      <Icon name="lock" size={14} />
      <span>
        <a href="#/ajustes/ia">{answer?.label ?? engine.models.answer}</a> {answer?.where === 'local' ? 'neste computador' : answer?.where === 'openrouter' ? 'pelo OpenRouter' : 'pela API do Gemini'}
      </span>
    </p>
  )
}
