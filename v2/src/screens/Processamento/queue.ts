// The local work queue, built on the fixture. fixtures/records.ts has four jobs;
// this expands them into one row per conversation and kind of work so the queue
// can be read per conversation. job-1 (64%, ~3 min) stays the job in focus, as the
// title bar shows. Failures exist only in the "falhas" state.
import { chatById, data } from '../../fixtures/index.ts'

export type Kind = 'significado' | 'resumos' | 'fatos' | 'eventos'
export type Status = 'pronto' | 'rodando' | 'pausado' | 'fila' | 'falhou'
export type Estado = 'rodando' | 'pausado' | 'falhas' | 'em-dia'

export const ESTADOS: Estado[] = ['rodando', 'pausado', 'falhas', 'em-dia']
export const parseEstado = (raw: string | null): Estado => (ESTADOS.includes(raw as Estado) ? (raw as Estado) : 'rodando')

interface KindInfo {
  label: string
  /** column header */
  short: string
  unit: [string, string]
  /** items per minute on this machine (measured on the last runs) */
  rate: number
  model: string
}

export const kinds: Record<Kind, KindInfo> = {
  significado: {
    label: 'Busca por significado',
    short: 'Significado',
    unit: ['mensagem', 'mensagens'],
    rate: 3.7,
    model: 'multilingual-e5-small',
  },
  resumos: {
    label: 'Resumos',
    short: 'Resumos',
    unit: ['trecho', 'trechos'],
    rate: 1.2,
    model: 'Qwen2.5 7B',
  },
  fatos: {
    label: 'Pessoas e fatos',
    short: 'Pessoas e fatos',
    unit: ['pessoa', 'pessoas'],
    rate: 1,
    model: 'Qwen2.5 7B',
  },
  eventos: {
    label: 'Eventos',
    short: 'Eventos',
    unit: ['trecho', 'trechos'],
    rate: 1.5,
    model: 'Qwen2.5 7B',
  },
}

export const KIND_ORDER: Kind[] = ['significado', 'resumos', 'fatos', 'eventos']

export interface Work {
  key: string
  chatId: string
  kind: Kind
  status: Status
  done: number
  total: number
  failure?: { count: number; reason: string; effect: string }
}

const msgCount = (chatId: string) => data.messages.filter((m) => m.chatId === chatId).length
const totals = (chatId: string): Record<Kind, number> => {
  const chat = chatById.get(chatId)!
  const chunks = Math.ceil(msgCount(chatId) / 10)
  return { significado: msgCount(chatId), resumos: chunks, fatos: chat.memberIds.length - 1, eventos: chunks }
}

const FOCUS_CHAT = data.jobs.find((j) => j.status === 'em-andamento')?.chatId ?? 'c-casamento'
const focusJob = data.jobs.find((j) => j.status === 'em-andamento')

export function buildQueue(estado: Estado, retried: string[] = []): Work[] {
  const rows: Work[] = []
  for (const chat of data.chats) {
    const t = totals(chat.id)
    for (const kind of KIND_ORDER) {
      const w: Work = { key: `${chat.id}:${kind}`, chatId: chat.id, kind, status: 'pronto', done: t[kind], total: t[kind] }
      if (estado !== 'em-dia' && chat.id === FOCUS_CHAT) {
        if (kind === 'significado') {
          w.status = estado === 'pausado' ? 'pausado' : 'rodando'
          // fractional on purpose: the fixture's 64% is the truth, counts are floored for display
          w.done = (focusJob?.progress ?? 0.64) * t[kind]
        } else {
          w.status = 'fila'
          w.done = 0
        }
      }
      rows.push(w)
    }
  }
  if (estado === 'falhas') {
    fail(rows, 'c-jorge:resumos', {
      count: 1,
      reason: 'O modelo parou de responder no segundo trecho: a memória de vídeo acabou enquanto outro programa usava a placa',
      effect: 'A conversa fica com o resumo só da primeira parte',
    })
    fail(rows, 'c-turma:eventos', {
      count: 2,
      reason: 'A resposta do modelo veio cortada em 2 trechos',
      effect: 'A linha do tempo fica sem os eventos desses 2 trechos',
    })
  }
  for (const k of retried) {
    const w = rows.find((r) => r.key === k)
    if (w?.status === 'falhou') {
      w.status = 'fila'
      w.failure = undefined
    }
  }
  return rows
}

function fail(rows: Work[], key: string, failure: NonNullable<Work['failure']>) {
  const w = rows.find((r) => r.key === key)!
  w.status = 'falhou'
  w.done = w.total - failure.count
  w.failure = failure
}

export const minutesLeft = (w: Work) => (w.total - w.done) / kinds[w.kind].rate

/** "cerca de 3 min", "cerca de 1 h 10 min" */
export function eta(min: number) {
  const m = Math.max(1, Math.round(min))
  if (m < 60) return `cerca de ${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return `cerca de ${h} h${r ? ` ${r} min` : ''}`
}

/** Cross-conversation work that is not tied to one chat (fixture job-3). */
export const globalJob = data.jobs.find((j) => j.kind === 'reconhecer-pessoas')!
export const GLOBAL_MIN = 2

/** How long until the conversation in focus is fully enriched (used by Importar too). */
export function focusEtaMinutes() {
  return buildQueue('rodando')
    .filter((w) => w.chatId === FOCUS_CHAT)
    .reduce((s, w) => s + minutesLeft(w), GLOBAL_MIN)
}

/** Rebuilding an index redoes that kind of work for every conversation. */
export function rebuildCost(kind: Kind) {
  const items = data.chats.reduce((s, c) => s + totals(c.id)[kind], 0)
  return { items, minutes: items / kinds[kind].rate }
}

/** Machine load for each state. Fixture hardware, plausible readings. */
export function machine(estado: Estado) {
  const hw = data.settings.hardware
  const working = estado === 'rodando' || estado === 'falhas'
  return {
    rows: [
      { label: 'Processador', value: working ? 0.38 : 0.03, detail: hw.cpu },
      { label: 'Placa de vídeo', value: working ? 0.64 : 0, detail: hw.gpu },
      { label: 'Memória', value: working ? 9.4 / hw.ramGb : 6.1 / hw.ramGb, detail: `${working ? '9,4' : '6,1'} de ${hw.ramGb} GB` },
      { label: 'Memória de vídeo', value: working ? 1.1 / hw.vramGb : 0, detail: `${working ? '1,1' : '0'} de ${hw.vramGb} GB` },
    ],
  }
}
