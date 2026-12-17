// The real job queue, as the screens read it.
import type { JobKind, UiJob } from '../../../../shared/api.ts'

export type Kind = JobKind
export type Status = 'pronto' | 'rodando' | 'pausado' | 'fila' | 'falhou' | 'esperando'

export const KIND_ORDER: Kind[] = ['index', 'media', 'embed', 'extract', 'summarize', 'profile']

/** the kinds each chat has; profiles run once over all of them */
export const CHAT_KINDS = KIND_ORDER.filter((k) => k !== 'profile')

export const kinds: Record<Kind, { label: string; short: string; needsKey: boolean }> = {
  index: { label: 'Busca por palavras', short: 'Palavras', needsKey: false },
  media: { label: 'Áudios, fotos e vídeos', short: 'Mídia', needsKey: true },
  embed: { label: 'Busca por significado', short: 'Significado', needsKey: true },
  summarize: { label: 'Resumos', short: 'Resumos', needsKey: true },
  extract: { label: 'Fatos e acontecimentos', short: 'Fatos', needsKey: true },
  profile: { label: 'Perfis das pessoas', short: 'Perfis', needsKey: true },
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
// a job with no chat (profiles) runs over every chat
export const jobLabel = (j: UiJob) => (j.chatName ? `${kinds[j.kind].label} em ${j.chatName}` : kinds[j.kind].label)
