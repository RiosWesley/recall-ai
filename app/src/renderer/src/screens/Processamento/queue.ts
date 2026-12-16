// The real job queue, as the screens read it.
import type { JobKind, UiJob } from '../../../../shared/api.ts'

export type Kind = JobKind
export type Status = 'pronto' | 'rodando' | 'pausado' | 'fila' | 'falhou' | 'esperando'

export const KIND_ORDER: Kind[] = ['index', 'embed', 'summarize', 'extract']

export const kinds: Record<Kind, { label: string; short: string; needsKey: boolean }> = {
  index: { label: 'Busca por palavras', short: 'Palavras', needsKey: false },
  embed: { label: 'Busca por significado', short: 'Significado', needsKey: true },
  summarize: { label: 'Resumos', short: 'Resumos', needsKey: true },
  extract: { label: 'Fatos e acontecimentos', short: 'Fatos', needsKey: true },
}

const STATUS: Record<UiJob['status'], Status> = {
  done: 'pronto',
  running: 'rodando',
  paused: 'pausado',
  queued: 'fila',
  failed: 'falhou',
  blocked: 'esperando',
}

export const statusOf = (j: UiJob): Status => STATUS[j.status]
export const jobLabel = (j: UiJob) => `${kinds[j.kind].label} em ${j.chatName}`
