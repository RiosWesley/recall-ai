import { useMemo } from 'react'
import { chatName } from '../../../data/directory'
import { tone } from '../../../components/Orb/families'
import type { ChatInfo } from '../model/chats'
import { formatShortMonth } from '../model/format'
import { busiestMonth, stackLayers, yearTotals } from '../model/archive'
import './ArchiveBand.css'

const W = 10
const H = 120
const nf = new Intl.NumberFormat('pt-BR')
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })

/**
 * Every conversation shown, stacked on the list's own time axis: when you wrote most and with whom,
 * how many messages each year holds and the busiest month.
 */
export function ArchiveBand({ infos, axis }: { infos: ChatInfo[]; axis: string[] }) {
  const series = useMemo(() => infos.map((i) => ({ id: i.chat.id, months: i.months })), [infos])
  const layers = useMemo(() => stackLayers(axis, series, W, H), [axis, series])
  const years = useMemo(() => yearTotals(axis, series), [axis, series])
  const peak = useMemo(() => busiestMonth(series), [series])
  const total = infos.reduce((n, i) => n + i.chat.messageCount, 0)
  const family = new Map(infos.map((i) => [i.chat.id, i.chat.family]))

  return (
    <section className="archive" aria-label="Todas as conversas no tempo">
      <div className="archive__text">
        <h2 className="archive__title">{infos.length > 1 ? 'Todas juntas' : 'No tempo'}</h2>
        {peak && (
          <p className="archive__peak rk-num">
            Mês mais movimentado: <strong>{formatShortMonth(`${peak.month}-15`)}</strong>, {nf.format(peak.count)} mensagens
            {infos.length > 1 && `, a maior parte em ${chatName(peak.leadId)}`}
          </p>
        )}
        {infos.length > 1 && (
          <ul className="archive__legend">
            {infos.map((i) => (
              <li key={i.chat.id}>
                <i style={{ background: tone(i.chat.family, 2), boxShadow: `inset 0 0 0 1px ${tone(i.chat.family, 3)}` }} aria-hidden />
                <span className="archive__name">{i.chat.name}</span>
                <span className="rk-num">{pct.format(i.chat.messageCount / Math.max(1, total))}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="archive__chart">
        <svg className="archive__stream" viewBox={`0 0 ${axis.length * W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${nf.format(total)} mensagens por mês, cada conversa em sua cor`}>
          {layers.map((l) => (
            <path key={l.id} d={l.d} style={{ fill: tone(family.get(l.id) ?? 'noir', 2), stroke: tone(family.get(l.id) ?? 'noir', 3) }} />
          ))}
        </svg>
        <ol className="archive__years" style={{ gridTemplateColumns: `repeat(${axis.length}, 1fr)` }}>
          {years.map((y) => (
            <li key={y.year} style={{ gridColumn: `${y.start + 1} / span ${y.span}` }}>
              <span className="archive__year">{y.year}</span>
              <span className="archive__count rk-num">{nf.format(y.count)}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="archive__total rk-num">
        <strong>{nf.format(total)}</strong>
        no total
      </p>
    </section>
  )
}
