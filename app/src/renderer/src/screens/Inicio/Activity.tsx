import type { CSSProperties } from 'react'
import { HomeSection } from './HomeSection'
import { countOf, monthLabel } from './format'
import { monthSeries } from './model'
import './Activity.css'

/** How much was said each month, over the whole archive: busy and quiet stretches at a glance. */
export function Activity({ monthly }: { monthly: { month: string; count: number }[] }) {
  const series = monthSeries(monthly)
  if (series.length < 2) return null
  const peak = series.reduce((a, b) => (b.count > a.count ? b : a))
  const years = [...Map.groupBy(series, (m) => m.month.slice(0, 4))]
  const current = series[series.length - 1]
  const said = (m: { month: string; count: number }) => `${monthLabel(m.month)}: ${countOf(m.count, 'mensagem', 'mensagens')}`
  return (
    <HomeSection title="Atividade" note="mensagens por mês" link={{ href: '#/linha-do-tempo', label: 'Linha do tempo' }}>
      <div className="activity">
        <div className="activity__bars" role="img" aria-label={`Mensagens por mês, de ${monthLabel(series[0].month)} a ${monthLabel(current.month)}. Mês mais movimentado, ${said(peak)}.`}>
          {series.map((m) => (
            <span key={m.month} className={`activity__bar ${m === peak ? 'is-peak' : ''} ${m.count ? '' : 'is-empty'}`} style={{ '--h': m.count / peak.count } as CSSProperties} title={said(m)} />
          ))}
        </div>
        <div className="activity__axis" aria-hidden>
          {years.map(([year, months]) => (
            <span key={year} style={{ flexGrow: months.length }}>
              {months.length >= 3 ? year : ''}
            </span>
          ))}
        </div>
      </div>
      <dl className="activity__facts">
        <div>
          <dt>Mês mais movimentado</dt>
          <dd>
            {monthLabel(peak.month)} <span>{countOf(peak.count, 'mensagem', 'mensagens')}</span>
          </dd>
        </div>
        <div>
          <dt>Mês mais recente</dt>
          <dd>
            {monthLabel(current.month)} <span>{countOf(current.count, 'mensagem', 'mensagens')}</span>
          </dd>
        </div>
      </dl>
    </HomeSection>
  )
}
