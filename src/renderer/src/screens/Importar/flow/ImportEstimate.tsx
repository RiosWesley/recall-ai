import type { WorkLeft } from '../../../../../shared/estimate.ts'
import { modeInfo } from '../../../../../shared/engineModes.ts'
import { useEstimates } from '../../../components/Estimate/useEstimates'
import { EstimateModes } from '../../../components/Estimate/EstimateModes'
import { EstimateNote } from '../../../components/Estimate/EstimateNote'
import { minutesRange, usdRange } from '../../../lib/estimateText'
import { readable, type Item } from './model'
import './ImportEstimate.css'

/** What the chosen files add: their new messages (a merge leaves out what is already here) and media. */
function workOf(items: Item[]): WorkLeft {
  let messages = 0
  let mediaFiles = 0
  for (const i of readable(items)) {
    const p = i.preview!
    const known = i.target === 'new' ? 0 : (p.matches.find((m) => m.chatId === i.target)?.overlap ?? 0)
    messages += Math.max(0, p.messageCount - known)
    mediaFiles += p.mediaFiles
  }
  return { messages, embedMessages: messages, mediaFiles }
}

/** Before importing: what processing these files should cost and take, in the mode in use or another. */
export function ImportEstimate({ items }: { items: Item[] }) {
  const { mode, current, pick, of } = useEstimates()
  const work = workOf(items)
  const e = of(work)
  if (!e || !mode || !work.messages) return null
  return (
    <section className="imp-est" aria-labelledby="imp-est-title">
      <div className="imp-est__head">
        <h3 id="imp-est-title" className="imp-est__title">
          Para processar depois de guardar
        </h3>
        <EstimateModes mode={mode} current={current} onPick={pick} />
      </div>
      <p className="imp-est__line rk-num">
        <strong>{usdRange(e.usd)}</strong>, {minutesRange(e.minutes)} no modo {modeInfo(mode).name}
        {mode !== current && ', se você trocar para ele'}.
      </p>
      <EstimateNote e={e} mode={mode} />
    </section>
  )
}
