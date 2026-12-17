// The media of a message as the renderer sees it: the stored file's address, and what was read from it.
import type { UiMedia } from '../../shared/api.ts'
import { captionOf, typeOfExt } from '../../core/media/attachments.ts'

/** Served by mediaScheme.ts (kept apart: this file must load without Electron, for tests). */
export const MEDIA_SCHEME = 'recall-media'
export const mediaUrl = (sha256: string, ext: string) => `${MEDIA_SCHEME}://arquivo/${sha256}.${ext}`

/** Correlated subqueries over `messages` (no alias), so any message query can carry its media. */
export const MEDIA_COLUMNS = `(SELECT json_object('sha', f.sha256, 'ext', f.ext, 'size', f.size, 'skipped', f.skipped) FROM media_files f WHERE f.message_id = messages.id) AS media_file,
  (SELECT json_object('kind', t.kind, 'text', t.text, 'model', t.model, 'attempts', t.attempts) FROM media_texts t WHERE t.message_id = messages.id) AS media_text`

export interface MediaColumns {
  media_file?: string | null
  media_text?: string | null
}

/** A failed reading is retried by the media job this many times (src/core/media/understand.ts). */
const GIVES_UP_AFTER = 3

export function mediaOf(row: MediaColumns & { body: string }): UiMedia | null {
  if (!row.media_file) return null
  const f = JSON.parse(row.media_file) as { sha: string | null; ext: string; size: number; skipped: string | null }
  const type = typeOfExt(f.ext)
  if (!type) return null
  const t = row.media_text ? (JSON.parse(row.media_text) as { kind: 'transcricao' | 'descricao'; text: string | null; model: string; attempts: number }) : null
  const status: UiMedia['status'] =
    f.skipped === 'grande' ? 'grande' : f.skipped || (t && !t.text && t.attempts >= GIVES_UP_AFTER) ? 'falhou' : t?.text ? 'lido' : 'pendente'
  return {
    type,
    url: f.sha ? mediaUrl(f.sha, f.ext) : null,
    size: f.size,
    status,
    reading: t?.text ? { kind: t.kind, text: t.text, model: t.model } : null,
    caption: captionOf(row.body),
  }
}
