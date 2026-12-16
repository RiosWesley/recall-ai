import { Chip } from '../../components/Chip/Chip'
import { plural } from '../../lib/format'
import type { Order, SearchResult } from './search/engine'
import type { ParamPatch } from './useHashParams'
import './ResultsBar.css'

interface Props {
  result: SearchResult
  order: Order
  meaningReady: boolean
  onChange: (patch: ParamPatch) => void
}

/** Count, how it matched, then sort. */
export function ResultsBar({ result, order, meaningReady, onChange }: Props) {
  const { hitCount, byVia } = result
  return (
    <div className="rbar">
      <p className="rbar__summary" aria-live="polite">
        <strong>{hitCount === 0 && !meaningReady ? 'Nada pelas palavras' : plural(hitCount, 'mensagem', 'mensagens')}</strong>
        {hitCount > 0 && <span className="rbar__via rbar__via--palavras">{byVia.palavras} pelas palavras</span>}
        {!meaningReady ? (
          <span className="rbar__pending" role="status">
            procurando pelo significado…
          </span>
        ) : (
          hitCount > 0 && <span className="rbar__via rbar__via--significado">{byVia.significado} pelo significado</span>
        )}
      </p>
      <div className="rbar__order" role="group" aria-label="Ordenar">
        <span className="t-label">Ordenar por</span>
        <Chip selected={order === 'relevancia'} onClick={() => onChange({ ordem: undefined })}>
          Relevância
        </Chip>
        <Chip selected={order === 'data'} onClick={() => onChange({ ordem: 'data' })}>
          Data
        </Chip>
      </div>
    </div>
  )
}
