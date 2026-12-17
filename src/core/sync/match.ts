// Which Recall chat a WhatsApp conversation is, when the person chooses to keep it in sync.
// The order of evidence, strongest first:
//   1. messages: recent messages from WhatsApp already stored in one chat (same minute, same text);
//   2. phone: a direct chat whose contact was exported as a bare number, equal to this one;
//   3. name: the chat (or its one other participant) has the contact's saved name, or the group's subject.
// Two candidates with the same evidence is not a guess: the conversation becomes a new chat, since a
// wrong merge mixes two people's messages and a separate chat only costs a duplicate. The person can
// then join it by hand (src/core/chats/merge.ts), which records the reason 'manual'.
import type { Db } from '../db/open.ts'
import { looksLikePhone, normName, samePhone } from './names.ts'

export type MatchReason = 'mensagens' | 'telefone' | 'nome' | 'nova' | 'ambigua' | 'manual'

export interface MatchTarget {
  jid: string
  kind: 'group' | 'direct'
  /** group subject, or the contact's saved name */
  name: string | null
  /** digits of the contact's phone, for direct chats */
  phone: string | null
}

/** A recent message as it would be stored: wall-clock minute and text. */
export interface RecentText {
  at: string
  body: string
}

export interface MatchResult {
  chatId: number | null
  reason: MatchReason
}

const MIN_OVERLAP = 2
const MIN_SHARE = 0.3

interface Candidate {
  id: number
  name: string
  kind: 'group' | 'direct'
  /** names of the participants who are not you */
  others: string[]
  messages: number
}

function candidates(db: Db, jid: string): Candidate[] {
  const chats = db
    .prepare(
      `SELECT c.id, c.name, c.kind, (SELECT count(*) FROM messages m WHERE m.chat_id = c.id) AS messages FROM chats c
       WHERE c.id NOT IN (SELECT chat_id FROM sync_chats WHERE chat_id IS NOT NULL AND jid != ?)`,
    )
    .all(jid) as Omit<Candidate, 'others'>[]
  const others = db.prepare('SELECT display_name FROM participant_person WHERE chat_id = ? AND is_self = 0').pluck()
  return chats.map((c) => ({ ...c, others: others.all(c.id) as string[] }))
}

function byMessages(db: Db, pool: Candidate[], recent: RecentText[]): number | null {
  const texts = recent.filter((r) => r.body.trim())
  if (!texts.length) return null
  const allowed = new Map(pool.map((c) => [c.id, c]))
  const lookup = db.prepare("SELECT DISTINCT chat_id FROM messages WHERE at = ? AND body = ? AND kind = 'text'").pluck()
  const overlap = new Map<number, number>()
  for (const r of texts) for (const id of lookup.all(r.at, r.body) as number[]) if (allowed.has(id)) overlap.set(id, (overlap.get(id) ?? 0) + 1)
  const ranked = [...overlap]
    .map(([id, n]) => ({ id, n, share: n / Math.max(1, Math.min(texts.length, allowed.get(id)!.messages)) }))
    .filter((x) => x.n >= Math.min(MIN_OVERLAP, texts.length) && x.share >= MIN_SHARE)
    .sort((a, b) => b.share - a.share || b.n - a.n)
  if (!ranked.length) return null
  // two chats holding the very same messages equally well: no way to tell them apart
  if (ranked.length > 1 && ranked[1].share === ranked[0].share && ranked[1].n === ranked[0].n) return null
  return ranked[0].id
}

const pick = (found: Candidate[], reason: MatchReason): MatchResult | null =>
  found.length === 1 ? { chatId: found[0].id, reason } : found.length > 1 ? { chatId: null, reason: 'ambigua' } : null

export function matchChat(db: Db, target: MatchTarget, recent: RecentText[] = []): MatchResult {
  const pool = candidates(db, target.jid).filter((c) => (target.kind === 'direct' ? c.kind === 'direct' && c.others.length <= 1 : true))

  const viaMessages = byMessages(db, pool, recent)
  if (viaMessages !== null) return { chatId: viaMessages, reason: 'mensagens' }

  const name = normName(target.name)
  if (target.kind === 'group') return pick(name ? pool.filter((c) => normName(c.name) === name) : [], 'nome') ?? { chatId: null, reason: 'nova' }

  const phone = target.phone
  const byPhone = phone ? pool.filter((c) => [c.name, ...c.others].some((n) => looksLikePhone(n) && samePhone(n, phone))) : []
  const byName = name ? pool.filter((c) => normName(c.name) === name || c.others.some((n) => normName(n) === name)) : []
  return pick(byPhone, 'telefone') ?? pick(byName, 'nome') ?? { chatId: null, reason: 'nova' }
}
