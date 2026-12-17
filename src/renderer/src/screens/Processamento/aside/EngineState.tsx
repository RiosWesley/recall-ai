import type { EngineStatus } from '../../../../../shared/api.ts'
import { useIpc } from '../../../data/useIpc'
import { navigate } from '../../../router/useHashRoute'
import { usd } from '../../../lib/format'
import { known } from '../../Ajustes/ia/usage/format'
import { WORK_LABEL, shortState, whereText } from '../../Ajustes/ia/engineText'
import { SideBlock } from './SideBlock'

/** "Neste computador: busca. No Gemini Flex: fatos, resumos, perfis." */
function placesOf(s: EngineStatus): string {
  const by = new Map<string, string[]>()
  for (const r of s.routes) by.set(whereText(r), [...(by.get(whereText(r)) ?? []), WORK_LABEL[r.work].toLowerCase()])
  return [...by].map(([where, works]) => `${where[0].toUpperCase()}${where.slice(1)}: ${works.join(', ')}.`).join(' ')
}

/** Which engine the AI steps use, where each runs, and what it has cost this month; all of it lives in Ajustes. */
export function EngineState() {
  const engine = useIpc('engine:status', [], ['engine:changed']).data
  const usage = useIpc('engine:usage', ['mes'], ['jobs:changed']).data
  if (!engine) return null
  const t = usage?.total
  const link = engine.configured ? (engine.mode === 'local' ? 'Ver o motor' : 'Ver gastos') : engine.missing === 'chave' ? 'Configurar a chave' : 'Baixar o motor local'
  return (
    <SideBlock title="Motor de IA">
      <p className="prc-side__main">{shortState(engine)}</p>
      <p className="prc-side__note">{engine.configured ? placesOf(engine) : 'Novas tarefas de IA esperam; a busca por palavras continua.'}</p>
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
        {link}
      </a>
    </SideBlock>
  )
}
