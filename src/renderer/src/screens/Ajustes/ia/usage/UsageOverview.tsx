import type { UsageSummary } from '../../../../../../shared/api.ts'
import { colorsOf, daysBetween, formatDay, int, known, localDay, usd } from './format'
import { DailyCostChart } from './DailyCostChart'
import { CostSplit } from './CostSplit'
import { TokenTotals } from './TokenTotals'
import './usage.css'

/** The total first, then cost per day, how it splits by kind of work, and the token totals. */
export function UsageOverview({ usage, period }: { usage: UsageSummary; period: 'mes' | 'tudo' }) {
  const t = usage.total
  const today = new Date()
  const from = period === 'mes' ? localDay(new Date(today.getFullYear(), today.getMonth(), 1)) : (usage.byDay[0]?.day ?? localDay(today))
  const days = daysBetween(from, localDay(today))
  const colors = colorsOf(usage)

  return (
    <div className="aj-usage__card">
      <div className="aj-usage__top">
        <div className="aj-usage__total rk-num">
          <p className="aj-usage__amount">{known(usd(t.costUsd), t.unpriced, t.calls)}</p>
          <p className="aj-usage__sub">
            {int(t.calls)} {t.calls === 1 ? 'chamada' : 'chamadas'} · {formatDay(days[0])} a {formatDay(days.at(-1)!)}
          </p>
          {usage.byProvider.map((p) => (
            <p key={p.provider} className="aj-usage__sub">
              {p.provider === 'openrouter' ? `OpenRouter: ${usd(p.costUsd)}, o valor cobrado` : `Gemini: ${usd(p.costUsd)}, estimado pelo preço de tabela`}
            </p>
          ))}
          {usage.local.calls > 0 && (
            <p className="aj-usage__sub">
              {usage.local.calls === t.calls ? 'Todas' : int(usage.local.calls)} neste computador, sem custo
            </p>
          )}
        </div>
        <TokenTotals total={t} />
      </div>
      <DailyCostChart days={days} byDay={usage.byDay} colors={colors} />
      <CostSplit usage={usage} colors={colors} />
    </div>
  )
}
