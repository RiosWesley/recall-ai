// The text a media message stands for once a model read it. The original message row never changes:
// this text is put together whenever a message is read for search, chunks, windows and answers, and
// it always says it is a transcription or a description, so no one takes it for typed text.
import { captionOf, typeOfExt } from './attachments.ts'

const LABEL = { audio: 'Áudio, transcrição automática', image: 'Imagem, descrição automática', video: 'Vídeo, descrição automática' } as const

/** The label a derived text carries, by the stored file's extension. */
export const derivedLabel = (ext: string | null) => LABEL[(ext && typeOfExt(ext)) || 'image']

/**
 * SQL pieces that bring the derived text of a message `m` along: join `JOIN_DERIVED` and select
 * `DERIVED_COLUMNS`. Only a finished reading counts.
 */
export const JOIN_DERIVED = 'LEFT JOIN media_texts dt ON dt.message_id = m.id AND dt.text IS NOT NULL LEFT JOIN media_files df ON df.message_id = m.id'
export const DERIVED_COLUMNS = 'dt.text AS derived_text, df.ext AS derived_ext'

/** "[Áudio, transcrição automática] ..." plus the caption, when the person wrote one. */
export function mediaText(body: string, derived: string, ext: string | null): string {
  const caption = captionOf(body)
  return `[${derivedLabel(ext)}] ${derived.trim()}${caption ? `\n[Legenda] ${caption}` : ''}`
}

/** The text a message stands for: its body, or for a media message that was read, the reading. */
export const readableBody = (m: { kind: string; body: string; derived_text?: string | null; derived_ext?: string | null }) =>
  m.kind === 'media' && m.derived_text ? mediaText(m.body, m.derived_text, m.derived_ext ?? null) : m.body

/** Told to a model whenever what it reads holds media text. */
export const MEDIA_NOTE =
  'Linhas que começam com [Áudio, transcrição automática], [Imagem, descrição automática] ou [Vídeo, descrição automática] não foram digitadas: são a transcrição ou a descrição, feita por um modelo, de um áudio, foto ou vídeo enviado na conversa, e podem ter erros. [Legenda] é o que a pessoa escreveu junto.'
