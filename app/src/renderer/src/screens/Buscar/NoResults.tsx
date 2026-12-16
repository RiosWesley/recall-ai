import { chatById, personById, today } from '../../data/directory'
import { formatDate, plural } from '../../lib/format'
import { periods, type Filters } from './search/engine'
import type { ParamPatch } from './useHashParams'
import './NoResults.css'

interface Props {
  q: string
  filters: Filters
  /** matches with every filter off */
  unfiltered: number
  onChange: (patch: ParamPatch) => void
}

function activeFilters(f: Filters): { label: string; patch: ParamPatch }[] {
  const out: { label: string; patch: ParamPatch }[] = []
  if (f.pessoa) out.push({ label: `Tirar ${personById.get(f.pessoa)?.name}`, patch: { pessoa: undefined } })
  if (f.conversa) out.push({ label: `Tirar ${chatById.get(f.conversa)?.name}`, patch: { conversa: undefined } })
  if (f.de || f.ate) {
    const preset = periods(today).find((p) => p.de === f.de && p.ate === f.ate)
    const span = preset?.label.toLowerCase() ?? [f.de && `de ${formatDate(f.de)}`, f.ate && `até ${formatDate(f.ate)}`].filter(Boolean).join(' ')
    out.push({ label: `Qualquer data, não só ${span}`, patch: { de: undefined, ate: undefined } })
  }
  if (f.enviou) out.push({ label: 'Mensagens de qualquer pessoa', patch: { enviou: undefined } })
  return out
}

const where = (f: Filters, filtered: boolean) =>
  f.conversa
    ? `em ${chatById.get(f.conversa)?.name}`
    : f.pessoa
      ? `com ${personById.get(f.pessoa)?.name}`
      : filtered
        ? 'com esses filtros'
        : 'nas suas conversas'

/** Says exactly what was searched, then offers the filter to loosen. */
export function NoResults({ q, filters, unfiltered, onChange }: Props) {
  const loosen = activeFilters(filters)
  return (
    <div className="noresults" role="status">
      <h2 className="noresults__title">
        Nada sobre “{q.trim()}” {where(filters, loosen.length > 0)}
      </h2>
      <p className="noresults__text">
        {loosen.length === 0
          ? 'Tente uma palavra mais curta ou o nome de quem falou disso'
          : unfiltered > 0
            ? `Sem filtros, ${plural(unfiltered, 'mensagem fala', 'mensagens falam')} disso`
            : 'Mesmo sem filtros, nenhuma mensagem fala disso'}
      </p>
      <div className="noresults__actions">
        {loosen.map((l) => (
          <button key={l.label} type="button" className="btn" onClick={() => onChange(l.patch)}>
            {l.label}
          </button>
        ))}
        {loosen.length > 1 && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onChange({ pessoa: undefined, conversa: undefined, de: undefined, ate: undefined, enviou: undefined })}
          >
            Buscar sem filtros
          </button>
        )}
        {loosen.length === 0 && (
          <a className="btn noresults__ask" href={`#/perguntar?q=${encodeURIComponent(q.trim())}`}>
            Perguntar sobre “{q.trim()}”
          </a>
        )}
      </div>
    </div>
  )
}
