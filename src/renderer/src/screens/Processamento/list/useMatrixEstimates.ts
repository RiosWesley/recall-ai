import type { UiJob } from '../../../../../shared/api.ts'
import { workLeftOf, type Estimate, type WorkLeft } from '../../../../../shared/estimate.ts'
import type { Chat } from '../../../data/directory'
import { useEstimates } from '../../../components/Estimate/useEstimates'

/** Per chat with work left, and for all of them together: cost and time to finish in the chosen mode. */
export function useMatrixEstimates(rows: { chat: Chat; works: UiJob[] }[]) {
  const est = useEstimates()
  const byChat = new Map<string, Estimate>()
  const total: WorkLeft = { messages: 0, embedMessages: 0, mediaFiles: 0 }
  for (const { chat, works } of rows) {
    const w = workLeftOf(works, chat.messageCount, est.basis?.mediaLeft[chat.id] ?? 0)
    const e = w && est.of(w)
    if (!w || !e) continue
    byChat.set(chat.id, e)
    total.messages += w.messages
    total.embedMessages += w.embedMessages
    total.mediaFiles += w.mediaFiles
  }
  return { ...est, byChat, total: byChat.size ? est.of(total) : null }
}
