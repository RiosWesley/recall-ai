import { useEffect, useState } from 'react'
import { useIpc } from '../../../data/useIpc'
import { Segmented } from '../kit/Segmented'
import { Block } from '../parts/SettingsGroup'
import { UsageOverview } from './usage/UsageOverview'

type Period = 'mes' | 'tudo'
const PERIODS = [
  { value: 'mes' as const, label: 'Este mês' },
  { value: 'tudo' as const, label: 'Total' },
]

/** What the Gemini key has spent, per kind of work. `stamp` changes after a call made from this screen. */
export function UsageSection({ stamp }: { stamp: unknown }) {
  const [period, setPeriod] = useState<Period>('mes')
  const usage = useIpc('engine:usage', [period], ['jobs:changed'])
  const { reload } = usage
  useEffect(reload, [stamp, reload])
  const u = usage.data

  return (
    <Block title="Gastos" action={<Segmented legend="Período" hideLegend value={period} options={PERIODS} onChange={setPeriod} />}>
      {u ? (
        u.total.calls ? (
          <UsageOverview usage={u} period={period} />
        ) : (
          <p className="aj-usage__empty">Nenhum gasto registrado.</p>
        )
      ) : (
        <p className="aj-usage__empty">{usage.error ?? 'Lendo…'}</p>
      )}
    </Block>
  )
}
