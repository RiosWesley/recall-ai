// Import as an incremental merge: messages already stored are recognised by identity
// and left alone; only new ones are added. Nothing is ever deleted.
import type { Db } from '../db/open.ts'
import { parseExport, type ParseResult, type UnparsedLine } from './parse.ts'
import { readExport, type ExportSource } from './source.ts'
import { identities, placeInMinute, sha1 } from './identity.ts'

export interface ParsedExport {
  source: ExportSource
  parsed: ParseResult
  ids: string[]
  fileSha1: string
}

export interface ChatMatch {
  chatId: number
  name: string
  /** messages of this export already stored in that chat */
  overlap: number
  /** overlap over the smaller of the two: near 1 means the same chat */
  share: number
  sameName: boolean
}

export interface ImportPreview {
  fileName: string
  chatName: string
  format: string
  messageCount: number
  firstAt: string | null
  lastAt: string | null
  mediaFiles: number
  participants: { name: string; messages: number }[]
  unparsed: UnparsedLine[]
  matches: ChatMatch[]
  /** a participant who is already "you" in another chat */
  selfSuggestion: string | null
  /** this exact file was imported before */
  seenFile: boolean
}

export interface ImportTarget {
  /** merge into this chat; omit to create a new one */
  chatId?: number
  chatName?: string
  /** display name of the participant who is the user, or null if none of them */
  selfName: string | null
}

export interface ImportReport {
  importRunId: number
  chatId: number
  chatName: string
  total: number
  added: number
  alreadyPresent: number
  mediaFiles: number
  unparsed: UnparsedLine[]
  participants: { name: string; added: number }[]
}

export const loadExport = (path: string) => fromSource(readExport(path))

export function fromSource(source: ExportSource): ParsedExport {
  const parsed = parseExport(source.text)
  return { source, parsed, ids: identities(parsed.messages), fileSha1: sha1(source.text) }
}

const formatLabel = (p: ParseResult) =>
  p.format ? `${p.format.platform}/${p.format.dateOrder}/${p.format.clock}` : 'desconhecido'

export function previewImport(db: Db, ex: ParsedExport): ImportPreview {
  const { parsed, source } = ex
  const counts = new Map<string, number>()
  for (const m of parsed.messages) if (m.sender) counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1)

  const overlap = new Map<number, number>()
  const lookup = db.prepare('SELECT chat_id FROM messages WHERE identity = ?').pluck()
  for (const id of ex.ids) for (const chatId of lookup.all(id) as number[]) overlap.set(chatId, (overlap.get(chatId) ?? 0) + 1)

  const chats = db.prepare('SELECT c.id, c.name, count(m.id) AS n FROM chats c LEFT JOIN messages m ON m.chat_id = c.id GROUP BY c.id').all() as { id: number; name: string; n: number }[]
  // the same text at the same minute in another chat happens (forwards); only a real share counts
  const matches = chats
    .map((c) => {
      const o = overlap.get(c.id) ?? 0
      return { chatId: c.id, name: c.name, overlap: o, share: o / Math.max(1, Math.min(c.n, ex.ids.length)), sameName: c.name === source.chatName }
    })
    .filter((m) => m.share >= 0.2 || m.sameName)
    .sort((a, b) => b.share - a.share || Number(b.sameName) - Number(a.sameName))

  const selfNames = new Set(
    db.prepare('SELECT p.display_name FROM participants p JOIN people x ON x.id = p.person_id WHERE x.is_self = 1').pluck().all() as string[],
  )

  return {
    fileName: source.fileName,
    chatName: source.chatName,
    format: formatLabel(parsed),
    messageCount: parsed.messages.length,
    firstAt: parsed.messages[0]?.at ?? null,
    lastAt: parsed.messages.at(-1)?.at ?? null,
    mediaFiles: source.mediaCount,
    participants: [...counts].map(([name, messages]) => ({ name, messages })).sort((a, b) => b.messages - a.messages),
    unparsed: parsed.unparsed,
    matches,
    selfSuggestion: [...counts.keys()].find((n) => selfNames.has(n)) ?? null,
    seenFile: !!db.prepare('SELECT 1 FROM import_runs WHERE file_sha1 = ?').get(ex.fileSha1),
  }
}

function ensureSelfPerson(db: Db, name: string): number {
  const row = db.prepare('SELECT id FROM people WHERE is_self = 1').get() as { id: number } | undefined
  if (row) return row.id
  return Number(db.prepare('INSERT INTO people (name, is_self) VALUES (?, 1)').run(name).lastInsertRowid)
}

export function commitImport(db: Db, ex: ParsedExport, target: ImportTarget): ImportReport {
  const { parsed, source, ids } = ex
  const msgs = parsed.messages
  if (!msgs.length) throw new Error('Nenhuma mensagem reconhecida neste arquivo.')
  const senders = [...new Set(msgs.flatMap((m) => (m.sender ? [m.sender] : [])))]

  return db.transaction((): ImportReport => {
    let chatId = target.chatId
    if (chatId === undefined) {
      const kind = senders.length > 2 ? 'group' : 'direct'
      chatId = Number(db.prepare('INSERT INTO chats (name, kind) VALUES (?, ?)').run(target.chatName ?? source.chatName, kind).lastInsertRowid)
    } else if (senders.length > 2) {
      db.prepare("UPDATE chats SET kind = 'group' WHERE id = ?").run(chatId)
    }
    const chatName = (db.prepare('SELECT name FROM chats WHERE id = ?').pluck().get(chatId) as string | undefined) ?? ''
    if (!chatName) throw new Error(`chat ${chatId} not found`)

    const addParticipant = db.prepare('INSERT OR IGNORE INTO participants (chat_id, display_name) VALUES (?, ?)')
    for (const s of senders) addParticipant.run(chatId, s)
    const participantId = new Map(
      (db.prepare('SELECT display_name, id FROM participants WHERE chat_id = ?').all(chatId) as { display_name: string; id: number }[]).map(
        (r) => [r.display_name, r.id],
      ),
    )

    if (target.selfName !== null) {
      if (!participantId.has(target.selfName)) throw new Error(`"${target.selfName}" não participa desta conversa`)
      const selfId = ensureSelfPerson(db, target.selfName)
      db.prepare('UPDATE participants SET person_id = NULL WHERE chat_id = ? AND person_id = ?').run(chatId, selfId)
      db.prepare('UPDATE participants SET person_id = ? WHERE id = ?').run(selfId, participantId.get(target.selfName))
    }

    const runId = Number(
      db
        .prepare('INSERT INTO import_runs (chat_id, file_name, file_sha1, format, total, added, already_present, media_files, unparsed) VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)')
        .run(chatId, source.fileName, ex.fileSha1, formatLabel(parsed), msgs.length, source.mediaCount, JSON.stringify(parsed.unparsed)).lastInsertRowid,
    )

    const stored = new Map(
      (db.prepare('SELECT identity, ord FROM messages WHERE chat_id = ?').all(chatId) as { identity: string; ord: number }[]).map((r) => [r.identity, r.ord]),
    )
    const known = new Map<number, number>()
    ids.forEach((id, i) => stored.has(id) && known.set(i, stored.get(id)!))
    const ord = placeInMinute((i) => msgs[i].at, msgs.length, known)

    const insert = db.prepare(
      'INSERT INTO messages (chat_id, identity, at, sec, ord, participant_id, kind, media_type, body, import_run_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    const addedBy = new Map<string, number>()
    let added = 0
    msgs.forEach((m, i) => {
      if (known.has(i)) return
      insert.run(chatId, ids[i], m.at, m.sec, ord[i], m.sender ? participantId.get(m.sender)! : null, m.kind, m.mediaType, m.body, runId)
      added++
      if (m.sender) addedBy.set(m.sender, (addedBy.get(m.sender) ?? 0) + 1)
    })
    db.prepare('UPDATE import_runs SET added = ?, already_present = ? WHERE id = ?').run(added, known.size, runId)

    return {
      importRunId: runId,
      chatId,
      chatName,
      total: msgs.length,
      added,
      alreadyPresent: known.size,
      mediaFiles: source.mediaCount,
      unparsed: parsed.unparsed,
      participants: senders.map((name) => ({ name, added: addedBy.get(name) ?? 0 })),
    }
  })()
}
