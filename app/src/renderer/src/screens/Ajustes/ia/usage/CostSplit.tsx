import type { Purpose, UsageSummary } from '../../../../../../shared/api.ts'
import { LABELS, int, known, usd } from './format'

const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })

/** One stacked bar of the known cost, and one row per kind of work: value, share, tokens. */
export function CostSplit({ usage, colors }: { usage: UsageSummary; colors: Map<Purpose, string> }) {
  const knownTotal = usage.total.costUsd
  const share = (cost: number, unpriced: number, calls: number) =>
    unpriced === calls || !knownTotal ? '—' : cost / knownTotal < 0.01 && cost > 0 ? '< 1%' : pct.format(cost / knownTotal)

  return (
    <div className="aj-usage__split">
      {knownTotal > 0 && (
        <div className="aj-usage__bar" aria-hidden="true">
          {usage.byPurpose
            .filter((r) => r.costUsd > 0)
            .map((r) => (
              <span key={r.purpose} style={{ flexGrow: (r.costUsd / knownTotal) * 100, background: colors.get(r.purpose) }} />
            ))}
        </div>
      )}
      <ul className="aj-usage__list rk-num">
        {usage.byPurpose.map((r) => (
          <li key={r.purpose}>
            <span className="aj-usage__label">
              <i className="aj-usage__swatch" style={{ background: colors.get(r.purpose) }} aria-hidden="true" />
              {LABELS[r.purpose] ?? r.purpose}
            </span>
            <span className="aj-usage__value">{known(usd(r.costUsd), r.unpriced, r.calls)}</span>
            <span className="aj-usage__share">{share(r.costUsd, r.unpriced, r.calls)}</span>
            <span className="aj-usage__tok">{r.unmeasured === r.calls ? '—' : `${known(int(r.input + r.output), r.unmeasured, r.calls)} tokens`}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
