// The files of an export "com mídia": each message that names an attached file gets that file from
// the zip, stored by content hash. Runs after the messages are committed; reading a file again for a
// message that already has one does nothing, so importing the same zip twice costs only the reading.
import { basename, extname } from 'node:path'
import type { Db } from '../db/open.ts'
import type { ParsedMessage } from '../import/parse.ts'
import { readZipEntry, withZip, type ZipEntry } from '../import/zip.ts'
import { attachmentName, mediaKindOf } from './attachments.ts'
import { linkFile, MAX_BYTES, storeBytes } from './store.ts'

export interface ExportMediaReport {
  stored: number
  /** files over the size limit, recorded without the file */
  tooLarge: number
  /** messages naming a file the zip does not hold */
  missing: number
}

/** Maps each media message to its zip entry by the file name the export wrote; pure. */
export function mapAttachments(messages: Pick<ParsedMessage, 'kind' | 'body'>[], entries: Pick<ZipEntry, 'name'>[]): Map<number, string> {
  const byName = new Map(entries.map((e) => [basename(e.name).toLowerCase(), e.name]))
  const out = new Map<number, string>()
  messages.forEach((m, i) => {
    if (m.kind !== 'media') return
    const name = attachmentName(m.body)
    const entry = name && byName.get(basename(name).toLowerCase())
    if (entry) out.set(i, entry)
  })
  return out
}

export function storeExportMedia(db: Db, zipPath: string, messages: ParsedMessage[], messageIds: number[]): ExportMediaReport {
  const report: ExportMediaReport = { stored: 0, tooLarge: 0, missing: 0 }
  if (extname(zipPath).toLowerCase() !== '.zip') return report
  const hasFile = db.prepare('SELECT 1 FROM media_files WHERE message_id = ? AND sha256 IS NOT NULL')
  withZip(zipPath, (fd, entries) => {
    const byName = new Map(entries.map((e) => [e.name, e]))
    const mapped = mapAttachments(messages, entries)
    messages.forEach((m, i) => {
      if (m.kind === 'media' && attachmentName(m.body) && !mapped.has(i)) report.missing++
    })
    for (const [i, name] of mapped) {
      const kind = mediaKindOf(basename(name))
      const messageId = messageIds[i]
      if (!kind || messageId === undefined || hasFile.get(messageId)) continue
      const entry = byName.get(name)!
      if (entry.size > MAX_BYTES[kind.type]) {
        linkFile(db, { message_id: messageId, sha256: null, ext: kind.ext, size: entry.size, source: 'export', skipped: 'grande' })
        report.tooLarge++
        continue
      }
      try {
        const { sha256, size } = storeBytes(readZipEntry(fd, entry), kind.ext)
        linkFile(db, { message_id: messageId, sha256, ext: kind.ext, size, source: 'export' })
        report.stored++
      } catch {
        linkFile(db, { message_id: messageId, sha256: null, ext: kind.ext, size: entry.size, source: 'export', skipped: 'erro' })
      }
    }
  })
  return report
}
