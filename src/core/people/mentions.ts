// Someone talked about in one chat is often a person from another chat. Who a mentioned name is
// gets decided per chat: the user's answer (mention_links, migration 10) wins; without one, the name
// is linked on its own only when it is exactly the name of one person. Names that could be one of
// several people, or that match only part of a name, become questions, never guesses.
import type { Db } from '../db/open.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { nameKey } from './joins.ts'
import type { PersonKey } from './identity.ts'

/** normalised mentioned name -> key of the one person it names exactly */
export function mentionOwners(db: Db): Map<string, string> {
  const named = db.prepare('SELECT DISTINCT name, person_key FROM participant_person WHERE is_self = 0').all() as { name: string; person_key: string }[]
  const hinted = db.prepare("SELECT name_hint name, entity person_key FROM profiles WHERE name_hint IS NOT NULL AND entity NOT LIKE 'n:%'").all() as { name: string; person_key: string }[]
  const keys = new Map<string, Set<string>>()
  for (const r of [...named, ...hinted]) {
    const k = nameKey(r.name)
    if (k) keys.set(k, (keys.get(k) ?? new Set()).add(r.person_key))
  }
  return new Map([...keys].filter(([, people]) => people.size === 1).map(([k, people]) => [k, [...people][0]]))
}

export type MentionAnswer = 'mesma' | 'outra' | 'nao-sei'

/** A stored answer, as it is in the table. */
export interface MentionDecision {
  chatId: number
  nameKey: string
  answer: MentionAnswer
  /** 'mesma': a participant of the person the mention is */
  participantId: number | null
  /** 'outra': participants of the people it is not */
  rejected: number[]
}

const ref = (chatId: number, key: string) => `${chatId}|${key}`

function storedDecisions(db: Db): Map<string, MentionDecision> {
  const rows = db.prepare('SELECT chat_id, name_key, answer, participant_id, rejected FROM mention_links').all() as {
    chat_id: number
    name_key: string
    answer: MentionAnswer
    participant_id: number | null
    rejected: string
  }[]
  return new Map(rows.map((r) => [ref(r.chat_id, r.name_key), { chatId: r.chat_id, nameKey: r.name_key, answer: r.answer, participantId: r.participant_id, rejected: JSON.parse(r.rejected) as number[] }]))
}

/** participant id -> the person key it has now (joins move participants, never replace them) */
const personKeys = (db: Db) => new Map((db.prepare('SELECT participant_id, person_key FROM participant_person').all() as { participant_id: number; person_key: string }[]).map((r) => [r.participant_id, r.person_key]))

export type MentionResolver = (chatId: number, subject: string) => PersonKey | null

/** Who a name mentioned in a chat is now: the user's answer, else the exact-name link, else nobody known. */
export function mentionResolver(db: Db): MentionResolver {
  const owners = mentionOwners(db)
  const answers = storedDecisions(db)
  const keyOf = personKeys(db)
  return (chatId, subject) => {
    const k = nameKey(subject)
    const d = answers.get(ref(chatId, k))
    if (d?.answer === 'mesma') return (d.participantId !== null ? keyOf.get(d.participantId) : undefined) ?? null
    const auto = owners.get(k) ?? null
    if (auto && d?.answer === 'outra' && d.rejected.some((id) => keyOf.get(id) === auto)) return null
    return auto
  }
}

/** Someone a mentioned name could be. */
export interface MentionCandidate {
  key: PersonKey
  name: string
  /** the whole name is theirs, not only part of it */
  exact: boolean
}

interface Known {
  key: PersonKey
  name: string
  messages: number
  /** every normalised name they go by: as saved, as exported in each chat, as the facts suggest */
  names: Set<string>
  participantIds: number[]
}

function knownPeople(db: Db): Known[] {
  const rows = db
    .prepare(
      `SELECT v.participant_id, v.person_key, v.name, v.display_name, (SELECT count(*) FROM messages m WHERE m.participant_id = v.participant_id) n
       FROM participant_person v WHERE v.is_self = 0`,
    )
    .all() as { participant_id: number; person_key: string; name: string; display_name: string; n: number }[]
  const hints = new Map((db.prepare("SELECT entity, name_hint FROM profiles WHERE name_hint IS NOT NULL AND entity NOT LIKE 'n:%'").all() as { entity: string; name_hint: string }[]).map((r) => [r.entity, r.name_hint]))
  const out = new Map<string, Known>()
  for (const r of rows) {
    const p = out.get(r.person_key) ?? { key: r.person_key, name: r.name, messages: 0, names: new Set<string>(), participantIds: [] }
    p.messages += r.n
    p.participantIds.push(r.participant_id)
    for (const n of [r.name, r.display_name, hints.get(r.person_key) ?? '']) if (nameKey(n)) p.names.add(nameKey(n))
    out.set(r.person_key, p)
  }
  return [...out.values()].sort((a, b) => b.messages - a.messages)
}

/** 'exact' when the names are the same; 'part' when one is the first words of the other ("pedro" and "pedro duarte"). */
export function nameMatch(mention: string, name: string): 'exact' | 'part' | null {
  if (mention === name) return 'exact'
  const a = mention.split(' ')
  const b = name.split(' ')
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  // two or fewer letters say nothing about who it is
  if (short[0].length < 3) return null
  return short.every((t, i) => long[i] === t) ? 'part' : null
}

/** One mentioned name in one chat whose owner is worth a question. */
export interface MentionQuestion {
  chatId: number
  nameKey: string
  /** the spelling used most in this chat */
  name: string
  /** varias: could be more than one person; parte-do-nome: matches only part of someone's name; automatica: linked on its own by a bare first name */
  reason: 'varias' | 'parte-do-nome' | 'automatica'
  /** most present first */
  candidates: MentionCandidate[]
  /** who the mention counts as now */
  linked: PersonKey | null
  /** 'nao-sei' when it was asked and left open */
  answer: MentionAnswer | null
  /** facts and events that hang on the answer */
  stake: number
  /** a couple of source messages, from the weightiest facts */
  messageIds: number[]
}

/** Below this, a question costs the user more than a wrong link would. */
export const MIN_STAKE = 2

interface MentionGroup {
  chatId: number
  nameKey: string
  spellings: Map<string, number>
  facts: { importance: number; at: string; messageIds: number[] }[]
  events: number
}

/** Every (chat, mentioned name) with its facts, and the events of that chat that name it. */
function mentionGroups(db: Db): MentionGroup[] {
  const v = INDEX_VERSION.extract
  const facts = db
    .prepare(
      `SELECT f.chat_id, f.subject, coalesce(f.importance, 2) importance, coalesce(f.at, '') at, f.source_message_ids FROM facts f
       WHERE f.version = ? AND f.participant_id IS NULL AND f.subject IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM fact_links l WHERE l.fact_id = f.id AND l.kind IN ('repeat', 'doubt'))`,
    )
    .all(v) as { chat_id: number; subject: string; importance: number; at: string; source_message_ids: string }[]
  const groups = new Map<string, MentionGroup>()
  for (const f of facts) {
    const k = nameKey(f.subject)
    if (!k) continue
    const g: MentionGroup = groups.get(ref(f.chat_id, k)) ?? { chatId: f.chat_id, nameKey: k, spellings: new Map(), facts: [], events: 0 }
    g.spellings.set(f.subject, (g.spellings.get(f.subject) ?? 0) + 1)
    g.facts.push({ importance: f.importance, at: f.at, messageIds: JSON.parse(f.source_message_ids) as number[] })
    groups.set(ref(f.chat_id, k), g)
  }
  const events = db.prepare("SELECT chat_id, coalesce(people, '[]') people FROM events WHERE version = ? AND coalesce(importance, 2) >= 2").all(v) as { chat_id: number; people: string }[]
  for (const e of events) {
    for (const k of new Set((JSON.parse(e.people) as string[]).map(nameKey))) {
      const g = groups.get(ref(e.chat_id, k))
      if (g) g.events++
    }
  }
  return [...groups.values()]
}

const spelling = (g: MentionGroup) => [...g.spellings].sort((a, b) => b[1] - a[1])[0][0]

/**
 * The mentions worth asking about, most at stake first. A full name that is exactly one person's
 * is not asked; neither is a name nobody in the chats could be, nor one with little hanging on it.
 * `withOpen` also returns the ones answered "não sei" (the person sheet shows them, the review does not).
 */
export function mentionQuestions(db: Db, opts: { withOpen?: boolean } = {}): MentionQuestion[] {
  const people = knownPeople(db)
  const answers = storedDecisions(db)
  const keyOf = personKeys(db)
  const resolve = mentionResolver(db)
  const out: MentionQuestion[] = []
  for (const g of mentionGroups(db)) {
    const d = answers.get(ref(g.chatId, g.nameKey))
    if (d?.answer === 'mesma' || (d?.answer === 'nao-sei' && !opts.withOpen)) continue
    const stake = g.facts.filter((f) => f.importance >= 2).length + g.events
    if (stake < MIN_STAKE) continue
    const rejected = new Set((d?.answer === 'outra' ? d.rejected : []).map((id) => keyOf.get(id)))
    const candidates = people.flatMap((p): MentionCandidate[] => {
      if (rejected.has(p.key)) return []
      const how = [...p.names].map((n) => nameMatch(g.nameKey, n))
      return how.includes('exact') ? [{ key: p.key, name: p.name, exact: true }] : how.includes('part') ? [{ key: p.key, name: p.name, exact: false }] : []
    })
    if (!candidates.length) continue
    const exact = candidates.filter((c) => c.exact)
    const bare = !g.nameKey.includes(' ')
    // a full name that is exactly one person's needs no question
    if (exact.length === 1 && !bare) continue
    const reason = candidates.length > 1 ? 'varias' : exact.length ? 'automatica' : 'parte-do-nome'
    const weighty = [...g.facts].sort((a, b) => b.importance - a.importance || b.at.localeCompare(a.at))
    const messageIds = [...new Set(weighty.flatMap((f) => f.messageIds.slice(0, 1)))].slice(0, 2)
    out.push({ chatId: g.chatId, nameKey: g.nameKey, name: spelling(g), reason, candidates, linked: resolve(g.chatId, spelling(g)), answer: d?.answer ?? null, stake, messageIds })
  }
  return out.sort((a, b) => b.stake - a.stake || a.name.localeCompare(b.name))
}

/** A mention that counts as this person now, and how it got there. */
export interface MentionLink {
  chatId: number
  nameKey: string
  name: string
  facts: number
  /** decidida: the user said so; automatica: the name is exactly theirs */
  how: 'decidida' | 'automatica'
}

export function mentionLinksOf(db: Db, key: PersonKey): MentionLink[] {
  const resolve = mentionResolver(db)
  const answers = storedDecisions(db)
  return mentionGroups(db)
    .filter((g) => resolve(g.chatId, spelling(g)) === key)
    .map((g) => ({ chatId: g.chatId, nameKey: g.nameKey, name: spelling(g), facts: g.facts.length, how: answers.get(ref(g.chatId, g.nameKey))?.answer === 'mesma' ? ('decidida' as const) : ('automatica' as const) }))
    .sort((a, b) => b.facts - a.facts)
}

/** The chats where a mentioned name ('n:<key>' or a bare key) counts as nobody known: what linking it by hand would cover. */
export function unresolvedRefs(db: Db, name: string): MentionRef[] {
  const k = name.startsWith('n:') ? name.slice(2) : nameKey(name)
  const resolve = mentionResolver(db)
  return mentionGroups(db)
    .filter((g) => g.nameKey === k && resolve(g.chatId, spelling(g)) === null)
    .map((g) => ({ chatId: g.chatId, nameKey: g.nameKey }))
}

export interface MentionRef {
  chatId: number
  nameKey: string
}

export type MentionChoice = { kind: 'mesma'; personKey: PersonKey } | { kind: 'outra'; notKeys: PersonKey[] } | { kind: 'nao-sei' }

/** What the answers replaced, so they can be taken back exactly. */
export interface MentionUndo {
  rows: { chatId: number; nameKey: string; before: MentionDecision | null }[]
}

/** Participants of a person, most messages first: the first one anchors a decision. */
function participantsOf(db: Db, key: PersonKey): number[] {
  return db
    .prepare(
      `SELECT v.participant_id FROM participant_person v WHERE v.person_key = ? OR 'p' || v.participant_id = ?
       ORDER BY (SELECT count(*) FROM messages m WHERE m.participant_id = v.participant_id) DESC, v.participant_id`,
    )
    .pluck()
    .all(key, key) as number[]
}

export function decideMentions(db: Db, refs: MentionRef[], choice: MentionChoice): MentionUndo {
  return db.transaction((): MentionUndo => {
    const before = storedDecisions(db)
    let participantId: number | null = null
    let notIds: number[] = []
    if (choice.kind === 'mesma') {
      participantId = participantsOf(db, choice.personKey)[0] ?? null
      if (participantId === null) throw new Error('Pessoa não encontrada.')
      if (db.prepare('SELECT is_self FROM participant_person WHERE participant_id = ?').pluck().get(participantId) === 1) throw new Error('Uma pessoa citada não pode ser você.')
    }
    if (choice.kind === 'outra') notIds = choice.notKeys.flatMap((k) => participantsOf(db, k))
    const save = db.prepare(
      `INSERT INTO mention_links (chat_id, name_key, answer, participant_id, rejected, decided_at) VALUES (?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%S', 'now'))
       ON CONFLICT (chat_id, name_key) DO UPDATE SET answer = excluded.answer, participant_id = excluded.participant_id, rejected = excluded.rejected, decided_at = excluded.decided_at`,
    )
    const rows: MentionUndo['rows'] = []
    for (const r of refs) {
      const prev = before.get(ref(r.chatId, r.nameKey)) ?? null
      rows.push({ chatId: r.chatId, nameKey: r.nameKey, before: prev })
      // turning down someone adds to who it was already not
      const rejected = choice.kind === 'outra' ? [...new Set([...(prev?.answer === 'outra' ? prev.rejected : []), ...notIds])] : []
      save.run(r.chatId, r.nameKey, choice.kind, participantId, JSON.stringify(rejected))
    }
    return { rows }
  })()
}

/**
 * Puts back the answers `undo` replaced. After a merge took away the chat or the person of an answer
 * (the answers moved to the chat that stayed), the undo no longer fits and is refused with a message.
 */
export function undoMentions(db: Db, undo: MentionUndo) {
  const chatExists = db.prepare('SELECT 1 FROM chats WHERE id = ?').pluck()
  const participantExists = db.prepare('SELECT 1 FROM participants WHERE id = ?').pluck()
  const fits = undo.rows.every((r) => chatExists.get(r.chatId) && (r.before?.participantId == null || participantExists.get(r.before.participantId)))
  if (!fits) throw new Error('Essa resposta não pode mais ser desfeita porque a conversa foi juntada com outra. Responda de novo na ficha da pessoa.')
  const drop = db.prepare('DELETE FROM mention_links WHERE chat_id = ? AND name_key = ?')
  const put = db.prepare('INSERT INTO mention_links (chat_id, name_key, answer, participant_id, rejected) VALUES (?, ?, ?, ?, ?)')
  db.transaction(() => {
    for (const r of undo.rows) {
      drop.run(r.chatId, r.nameKey)
      if (r.before) put.run(r.chatId, r.nameKey, r.before.answer, r.before.participantId, JSON.stringify(r.before.rejected))
    }
  })()
}
