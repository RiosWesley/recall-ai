import { Chip } from '../../components/Chip/Chip'
import { formatDate, plural } from '../../lib/format'
import { chatName, personById } from '../../data/directory'
import type { Filters, Order, SearchResult, Semantic } from './search/engine'
import type { ParamPatch } from './useHashParams'
import './ResultsBar.css'

interface Props {
  result: SearchResult
  order: Order
  /** a newer search is on its way */
  pending: boolean
  onChange: (patch: ParamPatch) => void
}

/** Why meaning search did not take part, when it did not. */
const MEANING_OFF: Record<Exclude<Semantic, 'ok'>, string> = {
  'sem-chave': 'só pelas palavras: o motor de IA não está pronto (Ajustes), a busca pelo significado está desligada',
  'sem-indice': 'só pelas palavras: a busca pelo significado ainda está sendo preparada',
  erro: 'só pelas palavras: a busca pelo significado falhou agora',
}

/** Filters the main process read from the typed words ("em 2024", "eu disse"), said back in plain words. */
function readBack(f: Filters): string {
  return [
    f.enviou === 'voce' && 'enviadas por você',
    f.pessoa && `de ${personById.get(f.pessoa)?.name ?? 'alguém'}`,
    f.conversa && `em ${chatName(f.conversa)}`,
    f.de && `de ${formatDate(f.de)}`,
    f.ate && `até ${formatDate(f.ate)}`,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Count, how it matched, then sort. */
export function ResultsBar({ result, order, pending, onChange }: Props) {
  const { hitCount, byVia, semantic } = result
  const read = readBack(result.readFilters)
  return (
    <div className="rbar">
      <p className="rbar__summary" aria-live="polite">
        <strong>{plural(hitCount, 'mensagem', 'mensagens')}</strong>
        {hitCount > 0 && <span className="rbar__via rbar__via--palavras">{byVia.palavras} pelas palavras</span>}
        {pending ? (
          <span className="rbar__pending" role="status">
            buscando…
          </span>
        ) : semantic === 'ok' ? (
          hitCount > 0 && <span className="rbar__via rbar__via--significado">{byVia.significado} pelo significado</span>
        ) : (
          <span className="rbar__pending">{MEANING_OFF[semantic]}</span>
        )}
        {read && <span className="rbar__pending">Entendi: {read}</span>}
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
