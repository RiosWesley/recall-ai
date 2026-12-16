// The import walkthrough built on the fixture: Marina drops the export of
// "Casamento Bruna & Leo" (new) together with a newer export of "Família Duarte"
// (merge). Counts come from data.messages; only what a new export would add is
// stated here, and it is labelled as such.
import { chatById, data, personById, type Chat } from '../../fixtures/index.ts'

export function chatStats(chatId: string) {
  const msgs = data.messages.filter((m) => m.chatId === chatId)
  return {
    count: msgs.length,
    first: msgs[0]?.at.slice(0, 10) ?? '',
    last: msgs[msgs.length - 1]?.at.slice(0, 10) ?? '',
    senders: new Set(msgs.map((m) => m.senderId)).size,
  }
}

export interface DetectedFile {
  fileName: string
  sizeKb: number
  format: string
  chat: Chat
  /** present when the conversation is already in Recall */
  merge?: { newCount: number; known: number; newLast: string }
}

const casamento = chatById.get('c-casamento')!
const familia = chatById.get('c-familia')!

export const detected: DetectedFile[] = [
  {
    fileName: 'Conversa do WhatsApp com Casamento Bruna & Leo.zip',
    sizeKb: 38,
    format: 'Android, em português, sem mídia',
    chat: casamento,
  },
  {
    fileName: 'Conversa do WhatsApp com Família Duarte (1).txt',
    sizeKb: 14,
    format: 'Android, em português, sem mídia',
    chat: familia,
    // the newer export repeats all 45 stored messages and brings 9 from 11 to 16 dez.
    merge: { newCount: 9, known: chatStats('c-familia').count, newLast: '2026-12-16' },
  },
]

/** The conversation the rest of the flow follows. */
export const focus = casamento

/**
 * The fixture already holds this morning's import of the focus conversation:
 * the walkthrough is that import, so the start page shows the history before it.
 */
export const pastImports = data.imports
  .filter((i) => i.chatId !== focus.id)
  .sort((a, b) => b.importedAt.localeCompare(a.importedAt))

/** Step d: who in Casamento may already exist from other conversations. */
export type MatchKind = 'mesmo-numero' | 'talvez'
export interface Match {
  personId: string
  /** the person they may be; for same-number matches it is the same id */
  existingId: string
  kind: MatchKind
  /** why they may be the same: the shared number and where they appear, or the merge reason */
  detail: string
  mergeId?: string
}

const chatsOf = (personId: string) =>
  data.chats.filter((c) => c.id !== focus.id && c.memberIds.includes(personId)).map((c) => c.name)

export const matches: Match[] = focus.memberIds
  .filter((id) => !personById.get(id)?.isUser && chatsOf(id).length > 0)
  .map((id): Match => ({
    personId: id,
    existingId: id,
    kind: 'mesmo-numero',
    detail: `Mesmo número · ${chatsOf(id).join(', ')}`,
  }))
  .concat(
    data.merges
      .filter((m) => m.confidence >= 0.5 && focus.memberIds.includes(m.personIds[1]))
      .map((m): Match => ({
        personId: m.personIds[1],
        existingId: m.personIds[0],
        kind: 'talvez',
        detail: m.reasons[0],
        mergeId: m.id,
      })),
  )

/** Participants with no match anywhere: they arrive as new people. */
export const newcomers = focus.memberIds.filter(
  (id) => !personById.get(id)?.isUser && !matches.some((m) => m.personId === id),
)

/** Error walkthrough: three files dropped at once, each failing differently. */
export const failedFiles = {
  unknown: { fileName: 'Contrato apto 52 assinado.pdf', sizeKb: 412 },
  empty: { fileName: 'Conversa do WhatsApp com Thiago (2).txt', sizeKb: 1, lines: 2 },
  partial: {
    fileName: 'Conversa do WhatsApp com Corrida Ibirapuera (1).txt',
    understood: chatStats('c-corrida').count + 4,
    lines: [
      { n: 214, text: '3/22/26, 6:41 AM - Patrícia Gomes: Treino de amanhã mudou pra 6h15, portão 3' },
      { n: 215, text: '3/22/26, 6:44 AM - Sofia Mendes: Fechado' },
      { n: 216, text: '3/22/26, 6:52 AM - Leandro Vaz: Vou de bike, chego direto lá' },
      { n: 231, text: '3/29/26, 7:03 AM - Patrícia Gomes: Parabéns pelos 10 km, Marina! 52 min cravados' },
      { n: 232, text: '3/29/26, 7:05 AM - Thiago Ramos: Ela não parou de falar disso o caminho todo' },
      { n: 233, text: '3/29/26, 7:06 AM - Marina Duarte: Mentira, parei pra respirar' },
    ],
  },
}

export const MODELS_GB = 5.2
