import { useIpc } from '../../../data/useIpc'
import { navigate } from '../../../router/useHashRoute'
import { known, usd } from '../../Ajustes/ia/usage/format'
import { SideBlock } from './SideBlock'

/** Which engine the AI steps use and what it has cost this month; both live in Ajustes. */
export function EngineState() {
  const engine = useIpc('engine:status', []).data
  const usage = useIpc('engine:usage', ['mes'], ['jobs:changed']).data
  if (!engine) return null
  const t = usage?.total
  return (
    <SideBlock title="Motor de IA">
      <p className="prc-side__main">{engine.configured ? 'Gemini' : 'Gemini sem chave'}</p>
      <p className="prc-side__note">
        {engine.configured ? `Respostas com ${engine.models.answer}, fatos com ${engine.models.extract}` : 'Novas tarefas de IA esperam a chave; a busca por palavras continua.'}
      </p>
      {t && t.calls > 0 && (
        <p className="prc-side__note rk-num">
          Gasto neste mês: <strong>{known(usd(t.costUsd), t.unpriced, t.calls)}</strong>
        </p>
      )}
      <a
        className="rk-link"
        href="#/ajustes/ia"
        onClick={(e) => {
          e.preventDefault()
          navigate('/ajustes/ia')
        }}
      >
        {engine.configured ? 'Ver gastos' : 'Configurar a chave'}
      </a>
    </SideBlock>
  )
}
