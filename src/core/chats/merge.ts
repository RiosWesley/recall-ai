// Joining two chats that are one conversation, by hand: typically a synced chat that matched two
// imported chats equally (docs/sincronizacao.md) and became a chat of its own. The messages of
// `from` move into `into`; the ones `into` already has (same minute, same sender, same message: the
// sync's own rule, `sameMessage`) are dropped after whatever pointed at them points at the one kept.
// What was read from either chat is redone through the queue. Nothing is merged without the
// user's confirmation, and two chats that cannot be the same conversation are refused.
import type { Db } from '../db/open.ts'
import { sha1 } from '../import/identity.ts'
import { enqueueForChat } from '../indexing/handlers.ts'
import { sameMessage } from '../sync/ingest.ts'

export interface MergePlan {
  from: { id: number; name: string; messages: number }
  into: { id: number; name: string; messages: number }
  /** messages that come in */
  moved: number
  /** messages `into` already has: kept once */
  duplicates: number
}

interface Msg {
  id: number
  at: string
  ord: number
  participant_id: number | null
  kind: string
  body: string
  identity: string
}

interface Part {
  participant_id: number
  display_name: string
  is_self: number
  person_key: string
}

const hasSyncTables = (db: Db) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sync_chats'").get()

function chatOf(db: Db, id: number) {
  const c = db.prepare('SELECT id, name, kind, (SELECT count(*) FROM messages m WHERE m.chat_id = c.id) messages FROM chats c WHERE id = ?').get(id) as
    | { id: number; name: string; kind: string; messages: number }
    | undefined
  if (!c) throw new Error('Conversa não encontrada.')
  return c
}

function refuse(db: Db, fromId: number, intoId: number) {
  if (fromId === intoId) throw new Error('Escolha outra conversa para juntar.')
  const from = chatOf(db, fromId)
  const into = chatOf(db, intoId)
  if (from.kind !== into.kind) throw new Error('Uma é grupo e a outra é conversa individual: não são a mesma conversa.')
  // a conversation no longer kept in sync still points at its chat; only two that are kept now clash
  if (hasSyncTables(db) && (db.prepare('SELECT count(*) FROM sync_chats WHERE chat_id IN (?, ?) AND selected = 1').pluck().get(fromId, intoId) as number) > 1)
    throw new Error('As duas conversas recebem mensagens do WhatsApp: pare de manter uma delas em dia antes de juntar.')
  if (db.prepare("SELECT 1 FROM jobs WHERE chat_id IN (?, ?) AND status = 'running'").get(fromId, intoId))
    throw new Error('Uma das conversas está sendo processada agora. Tente de novo quando terminar ou pause em Processamento.')
  return { from, into }
}

/** Who each participant of `from` is in `into`: you are you, a name is the same name, and two direct chats share their one other person. */
function mapParticipants(db: Db, fromId: number, intoId: number, direct: boolean): Map<number, number | null> {
  const parts = db.prepare('SELECT participant_id, display_name, is_self, person_key FROM participant_person WHERE chat_id = ?')
  const from = parts.all(fromId) as Part[]
  const into = parts.all(intoId) as Part[]
  const others = (list: Part[]) => list.filter((p) => !p.is_self)
  return new Map(
    from.map((p) => {
      const same =
        (p.is_self ? into.find((q) => q.is_self) : undefined) ??
        into.find((q) => q.display_name === p.display_name) ??
        into.find((q) => q.person_key === p.person_key) ??
        (direct && !p.is_self && others(from).length === 1 && others(into).length === 1 ? others(into)[0] : undefined)
      return [p.participant_id, same?.participant_id ?? null]
    }),
  )
}

function plan(db: Db, fromId: number, intoId: number) {
  const { from, into } = refuse(db, fromId, intoId)
  const map = mapParticipants(db, fromId, intoId, from.kind === 'direct')
  const rows = db.prepare('SELECT id, at, ord, participant_id, kind, body, identity FROM messages WHERE chat_id = ? ORDER BY at, ord, id')
  const slot = (at: string, pid: number | null) => `${at}\u0000${pid ?? ''}`
  const kept = Map.groupBy(rows.all(intoId) as Msg[], (m) => slot(m.at, m.participant_id))
  const used = new Set<number>()
  const duplicates: [Msg, Msg][] = []
  const moves: [Msg, number | null][] = []
  for (const m of rows.all(fromId) as Msg[]) {
    const pid = m.participant_id === null ? null : (map.get(m.participant_id) ?? m.participant_id)
    const hit = kept.get(slot(m.at, pid))?.find((k) => !used.has(k.id) && sameMessage(k, m))
    if (hit) {
      used.add(hit.id)
      duplicates.push([m, hit])
    } else moves.push([m, pid])
  }
  return { from, into, map, duplicates, moves }
}

export function planMerge(db: Db, fromId: number, intoId: number): MergePlan {
  const p = plan(db, fromId, intoId)
  return { from: p.from, into: p.into, moved: p.moves.length, duplicates: p.duplicates.length }
}

/** Drops everything read from a chat (search pieces, vectors, summaries, facts, events) and its queued work. */
function dropDerived(db: Db, chatId: number) {
  db.prepare('DELETE FROM embeddings WHERE chunk_id IN (SELECT id FROM chunks WHERE chat_id = ?)').run(chatId)
  db.prepare('DELETE FROM chunks WHERE chat_id = ?').run(chatId)
  const facts = '(SELECT id FROM facts WHERE chat_id = @chat)'
  db.prepare(`DELETE FROM memory_vectors WHERE (kind = 'fact' AND item_id IN ${facts}) OR (kind = 'event' AND item_id IN (SELECT id FROM events WHERE chat_id = @chat))`).run({ chat: chatId })
  db.prepare(`DELETE FROM fact_links WHERE fact_id IN ${facts} OR other_id IN ${facts}`).run({ chat: chatId })
  for (const table of ['facts', 'events', 'summaries', 'extraction_runs', 'jobs']) db.prepare(`DELETE FROM ${table} WHERE chat_id = ?`).run(chatId)
}

/** The kept message takes over what pointed at its twin: the sync's record, the file and its reading, marked answers. */
function keepOne(db: Db, gone: Msg, kept: Msg, sync: boolean) {
  const has = (table: string, id: number) => db.prepare(`SELECT 1 FROM ${table} WHERE message_id = ?`).get(id)
  const fileOf = (id: number) => db.prepare('SELECT sha256 FROM media_files WHERE message_id = ?').get(id) as { sha256: string | null } | undefined
  const goneFile = fileOf(gone.id)
  const keptFile = fileOf(kept.id)
  if (goneFile?.sha256 && !keptFile?.sha256) {
    db.prepare('DELETE FROM media_files WHERE message_id = ?').run(kept.id)
    db.prepare('UPDATE media_files SET message_id = ? WHERE message_id = ?').run(kept.id, gone.id)
  }
  db.prepare('DELETE FROM media_files WHERE message_id = ?').run(gone.id)
  if (!has('media_texts', kept.id) && goneFile?.sha256 && !keptFile?.sha256) db.prepare('UPDATE media_texts SET message_id = ? WHERE message_id = ?').run(kept.id, gone.id)
  db.prepare('DELETE FROM media_texts WHERE message_id = ?').run(gone.id)
  if (sync) {
    db.prepare('UPDATE sync_messages SET message_id = ? WHERE message_id = ?').run(kept.id, gone.id)
    if (!has('sync_media', kept.id) && !fileOf(kept.id)?.sha256) db.prepare('UPDATE sync_media SET message_id = ? WHERE message_id = ?').run(kept.id, gone.id)
    db.prepare('DELETE FROM sync_media WHERE message_id = ?').run(gone.id)
  }
  retarget(db, gone.identity, kept.identity)
  db.prepare('DELETE FROM messages_fts WHERE rowid = ?').run(gone.id)
  db.prepare('DELETE FROM messages WHERE id = ?').run(gone.id)
}

/** Answers marked for the eval point at messages by identity. */
function retarget(db: Db, from: string, to: string) {
  if (from === to) return
  db.prepare('UPDATE OR IGNORE eval_case_targets SET identity = ? WHERE identity = ?').run(to, from)
  db.prepare('DELETE FROM eval_case_targets WHERE identity = ?').run(from)
}

/** A participant of `from` becomes the one it is in `into`: its messages, its link to a person and the answers about it follow. */
function foldParticipant(db: Db, gone: number, kept: number, sync: boolean) {
  const link = db.prepare('SELECT person_id FROM participants WHERE id = ?').pluck()
  const goneLink = link.get(gone) as number | null
  if (goneLink !== null && link.get(kept) === null) db.prepare('UPDATE participants SET person_id = ? WHERE id = ?').run(goneLink, kept)
  db.prepare('UPDATE messages SET participant_id = ? WHERE participant_id = ?').run(kept, gone)
  db.prepare('DELETE FROM person_dismissed WHERE a = ? OR b = ?').run(gone, gone)
  db.prepare('UPDATE mention_links SET participant_id = ? WHERE participant_id = ?').run(kept, gone)
  for (const r of db.prepare("SELECT chat_id, name_key, rejected FROM mention_links WHERE rejected != '[]'").all() as { chat_id: number; name_key: string; rejected: string }[]) {
    const ids = JSON.parse(r.rejected) as number[]
    if (ids.includes(gone)) db.prepare('UPDATE mention_links SET rejected = ? WHERE chat_id = ? AND name_key = ?').run(JSON.stringify([...new Set(ids.map((id) => (id === gone ? kept : id)))]), r.chat_id, r.name_key)
  }
  if (sync) {
    db.prepare('UPDATE OR IGNORE sync_participants SET participant_id = ?, chat_id = (SELECT chat_id FROM participants WHERE id = ?) WHERE participant_id = ?').run(kept, kept, gone)
    db.prepare('DELETE FROM sync_participants WHERE participant_id = ?').run(gone)
  }
  db.prepare('DELETE FROM participants WHERE id = ?').run(gone)
}

/** Merges `from` into `into` and queues `into` to be read again. `from` no longer exists afterwards. */
export function mergeChats(db: Db, fromId: number, intoId: number): MergePlan {
  const result = db.transaction((): MergePlan => {
    const p = plan(db, fromId, intoId)
    const sync = hasSyncTables(db)
    dropDerived(db, fromId)

    for (const [gone, kept] of p.duplicates) keepOne(db, gone, kept, sync)

    // what comes in goes after what the minute already holds, under the identity a re-export of `into` would give it
    const taken = new Set(db.prepare('SELECT identity FROM messages WHERE chat_id = ?').pluck().all(intoId) as string[])
    const lastOrd = new Map((db.prepare('SELECT at, max(ord) ord FROM messages WHERE chat_id = ? GROUP BY at').all(intoId) as { at: string; ord: number }[]).map((r) => [r.at, r.ord]))
    const nameOf = new Map((db.prepare('SELECT id, display_name FROM participants WHERE chat_id IN (?, ?)').all(fromId, intoId) as { id: number; display_name: string }[]).map((r) => [r.id, r.display_name]))
    const move = db.prepare('UPDATE messages SET chat_id = ?, ord = ?, identity = ? WHERE id = ?')
    for (const [m, pid] of p.moves) {
      const renamed = m.participant_id !== null && nameOf.get(pid!) !== nameOf.get(m.participant_id)
      let identity = m.identity
      if (renamed || taken.has(identity)) {
        const base = `${m.at}\u0000${pid === null ? '' : nameOf.get(pid)}\u0000${m.kind}\u0000${m.body}`
        let occ = 0
        do identity = sha1(`${base}\u0000${occ++}`)
        while (taken.has(identity))
      }
      taken.add(identity)
      const ord = (lastOrd.get(m.at) ?? -1) + 1
      lastOrd.set(m.at, ord)
      move.run(intoId, ord, identity, m.id)
      retarget(db, m.identity, identity)
    }

    for (const [gone, kept] of p.map) {
      if (kept !== null) foldParticipant(db, gone, kept, sync)
      else {
        db.prepare('UPDATE participants SET chat_id = ? WHERE id = ?').run(intoId, gone)
        if (sync) db.prepare('UPDATE OR IGNORE sync_participants SET chat_id = ? WHERE participant_id = ?').run(intoId, gone)
      }
    }

    db.prepare('UPDATE import_runs SET chat_id = ? WHERE chat_id = ?').run(intoId, fromId)
    db.prepare('UPDATE OR IGNORE mention_links SET chat_id = ? WHERE chat_id = ?').run(intoId, fromId)
    db.prepare('DELETE FROM mention_links WHERE chat_id = ?').run(fromId)
    if (sync) {
      // one WhatsApp conversation per chat: when both had one, the one not kept in sync lets go
      // (the one of `from` when neither is) and decides again if it is ever chosen
      const rows = db.prepare('SELECT jid, chat_id, selected FROM sync_chats WHERE chat_id IN (?, ?)').all(fromId, intoId) as { jid: string; chat_id: number; selected: number }[]
      if (rows.length > 1) {
        const stays = rows.find((r) => r.selected === 1) ?? rows.find((r) => r.chat_id === intoId)!
        for (const r of rows) if (r !== stays) db.prepare('UPDATE sync_chats SET chat_id = NULL, match_reason = NULL WHERE jid = ?').run(r.jid)
      }
      db.prepare("UPDATE sync_chats SET chat_id = ?, match_reason = 'manual' WHERE chat_id = ?").run(intoId, fromId)
      db.prepare('DELETE FROM sync_participants WHERE chat_id = ?').run(fromId)
    }
    db.prepare('DELETE FROM chats WHERE id = ?').run(fromId)
    return { from: p.from, into: p.into, moved: p.moves.length, duplicates: p.duplicates.length }
  })()
  enqueueForChat(db, intoId)
  return result
}
