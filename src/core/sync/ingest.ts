// Stores synced messages in their Recall chat without ever storing one twice:
//  - a WhatsApp message id already accounted for is skipped (live delivery and history overlap);
//  - a message already imported from a file is recognised (same minute, same sender, same kind,
//    same text; media and deleted messages by minute, sender and kind, since exports describe the
//    file differently) and only linked, never inserted again;
//  - what is inserted gets the identity the file importer would give it, so a later export of the
//    same chat finds it already there.
import type { Db } from '../db/open.ts'
import { sha1 } from '../import/identity.ts'
import type { SyncMessage } from './message.ts'
import { wallClock } from './message.ts'
import type { ParticipantResolver } from './participants.ts'

export interface IngestDeps {
  participantFor: ParticipantResolver
  /** local offset from UTC in minutes at a moment (unix seconds) */
  offset(ts: number): number
}

export interface IngestCount {
  added: number
  /** found already imported from a file */
  merged: number
}

/** Exports mark edited messages; WhatsApp's own text does not carry the mark. */
const EDIT_MARK = /\s*<(esta mensagem foi editada|mensagem editada|this message was edited)>\s*$/i
export const comparable = (s: string) =>
  s
    .replace(/[‎‏‪-‮⁦-⁩﻿]/g, '')
    .replace(/[  ]/g, ' ')
    .replace(EDIT_MARK, '')
    .replace(/\r\n?/g, '\n')
    .trim()

/**
 * Two messages of the same minute and sender are one when they are of the same kind and, for text
 * and system lines, say the same thing. Media and deleted messages are described differently by each export and by
 * WhatsApp, so the kind is all there is to compare. Used by the sync and by merging chats by hand.
 */
export const sameMessage = (a: { kind: string; body: string }, b: { kind: string; body: string }) =>
  a.kind === b.kind && (a.kind === 'media' || a.kind === 'deleted' || comparable(a.body) === comparable(b.body))

export const SYNC_FILE_NAME = 'WhatsApp (sincronização)'
export const SYNC_FORMAT = 'whatsapp-web'

export function createIngester(db: Db, deps: IngestDeps) {
  const seen = db.prepare('SELECT 1 FROM sync_messages WHERE chat_jid = ? AND wa_id = ?')
  const claim = db.prepare('INSERT OR IGNORE INTO sync_messages (chat_jid, wa_id, message_id) VALUES (?, ?, ?)')
  const sameMinute = db.prepare(
    `SELECT m.id, m.kind, m.body FROM messages m WHERE m.chat_id = ? AND m.at = ? AND m.participant_id = ?
     AND NOT EXISTS (SELECT 1 FROM sync_messages s WHERE s.message_id = m.id) ORDER BY m.ord, m.id`,
  )
  const occurrences = db.prepare('SELECT count(*) FROM messages WHERE chat_id = ? AND at = ? AND participant_id = ? AND kind = ? AND body = ?').pluck()
  const identityTaken = db.prepare('SELECT 1 FROM messages WHERE chat_id = ? AND identity = ?')
  const lastOrd = db.prepare('SELECT max(ord) FROM messages WHERE chat_id = ? AND at = ?').pluck()
  const displayName = db.prepare('SELECT display_name FROM participants WHERE id = ?').pluck()
  const insert = db.prepare(
    'INSERT INTO messages (chat_id, identity, at, sec, ord, participant_id, kind, media_type, body, import_run_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  // the file comes later (mediaDownload.ts), unless the message already has one (an export with media)
  const wantMedia = db.prepare(
    `INSERT OR IGNORE INTO sync_media (message_id, payload, ext, size) SELECT ?, ?, ?, ?
     WHERE NOT EXISTS (SELECT 1 FROM media_files WHERE message_id = ? AND sha256 IS NOT NULL)`,
  )
  const noteMedia = (messageId: number, m: SyncMessage) => m.media && wantMedia.run(messageId, m.media.payload, m.media.ext, m.media.size, messageId)

  function runFor(syncRunId: number, chatId: number): number {
    const key = `sync:${syncRunId}:${chatId}`
    const id = db.prepare('SELECT id FROM import_runs WHERE file_sha1 = ?').pluck().get(key) as number | undefined
    if (id !== undefined) return id
    return Number(
      db
        .prepare("INSERT INTO import_runs (chat_id, file_name, file_sha1, format, total, added, already_present) VALUES (?, ?, ?, ?, 0, 0, 0)")
        .run(chatId, SYNC_FILE_NAME, key, SYNC_FORMAT).lastInsertRowid,
    )
  }

  function alreadyImported(chatId: number, at: string, participantId: number, m: SyncMessage): number | null {
    const rows = sameMinute.all(chatId, at, participantId) as { id: number; kind: string; body: string }[]
    const hit = rows.find((r) => sameMessage(r, m))
    return hit?.id ?? null
  }

  function insertNew(chatId: number, at: string, sec: number, participantId: number, m: SyncMessage, importRunId: number): number {
    const sender = displayName.get(participantId) as string
    let occ = occurrences.get(chatId, at, participantId, m.kind, m.body) as number
    let identity: string
    do identity = sha1(`${at}\u0000${sender}\u0000${m.kind}\u0000${m.body}\u0000${occ++}`)
    while (identityTaken.get(chatId, identity))
    const prev = lastOrd.get(chatId, at) as number | null
    return Number(insert.run(chatId, identity, at, sec, prev === null ? 0 : prev + 1, participantId, m.kind, m.mediaType, m.body, importRunId).lastInsertRowid)
  }

  /** Stores the messages of one conversation in its Recall chat. */
  return function ingest(chatId: number, messages: SyncMessage[], syncRunId: number): IngestCount {
    return db.transaction((): IngestCount => {
      let added = 0
      let merged = 0
      let importRunId: number | null = null
      for (const m of [...messages].sort((a, b) => a.ts - b.ts)) {
        if (seen.get(m.chatJid, m.waId)) continue
        const { at, sec } = wallClock(m.ts, deps.offset(m.ts))
        const participantId = deps.participantFor(chatId, { fromMe: m.fromMe, jid: m.senderJid, pushName: m.pushName })
        const existing = alreadyImported(chatId, at, participantId, m)
        if (existing !== null) {
          claim.run(m.chatJid, m.waId, existing)
          noteMedia(existing, m)
          merged++
          continue
        }
        importRunId ??= runFor(syncRunId, chatId)
        const id = insertNew(chatId, at, sec, participantId, m, importRunId)
        claim.run(m.chatJid, m.waId, id)
        noteMedia(id, m)
        added++
      }
      if (importRunId !== null) {
        db.prepare('UPDATE import_runs SET total = total + ?, added = added + ?, already_present = already_present + ? WHERE id = ?').run(added + merged, added, merged, importRunId)
      }
      return { added, merged }
    })()
  }
}

export type Ingester = ReturnType<typeof createIngester>
