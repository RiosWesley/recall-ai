// How a media message reads on screen once a model transcribed or described it. The label always
// says it is automatic, so a transcription is never taken for something the person typed.
import type { UiMedia, UiMessage } from '../../../shared/api.ts'

/** "Transcrição automática do áudio", "Descrição automática da foto", ... */
export function readingLabel(media: UiMedia): string {
  if (media.type === 'audio') return 'Transcrição automática do áudio'
  return media.type === 'video' ? 'Descrição automática do vídeo' : 'Descrição automática da foto'
}

/** The text that stands for a message in lists and excerpts: its reading when there is one. */
export function messageText(m: UiMessage): string {
  const r = m.media?.reading
  if (!m.media || !r) return m.text
  return `${readingLabel(m.media)}: ${r.text}${m.media.caption ? `\n${m.media.caption}` : ''}`
}
