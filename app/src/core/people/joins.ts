// Joining participants into one person: suggested only on strong signals, applied only when the
// user confirms, always reversible. Links live on participants rows, which a re-import never
// replaces (INSERT OR IGNORE on chat + name), so they survive it.
import type { Db } from '../db/open.ts'
import { norm } from '../text.ts'
import { identityOf, listPeople, type PersonKey } from './identity.ts'

export type JoinReason = 'nome' | 'telefone'

export interface JoinSuggestion {
  /** the person that stays (more messages) and the one that would join it */
  keep: PersonKey
  join: PersonKey
  reason: JoinReason
  /** the two participants whose names matched; "são pessoas diferentes" is stored for this pair */
  pair: [number, number]
}

/** Digits of a name that is only a phone number, without +55 and with the mobile ninth digit. */
export function phoneKey(name: string): string | null {
  const bare = name.replace(/[\s\-().+ ‎‏‪-‮‐-―]/g, '')
  if (!/^\d{8,15}$/.test(bare)) return null
  let d = bare.length >= 12 && bare.startsWith('55') ? bare.slice(2) : bare
  // ponytail: Brazilian numbers only; DDD + 8-digit mobile gains its 9. Other countries compare as typed
  if (d.length === 10 && /[6-9]/.test(d[2])) d = `${d.slice(0, 2)}9${d.slice(2)}`
  return d
}

/** "Ana  Paula 🌸" and "ana paula" are the same name. */
export const nameKey = (name: string) => norm(name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function suggestJoins(db: Db): JoinSuggestion[] {
  const rows = db.prepare('SELECT participant_id, chat_id, display_name, name, person_key FROM participant_person WHERE is_self = 0').all() as {
    participant_id: number
    chat_id: number
    display_name: string
    name: string
    person_key: string
  }[]
  const dismissed = new Set((db.prepare('SELECT a, b FROM person_dismissed').all() as { a: number; b: number }[]).map((d) => `${d.a}-${d.b}`))
  const volume = new Map(listPeople(db).map((p) => [p.key, p.messages]))

  const groups = new Map<string, typeof rows>()
  const keyOf = (name: string) => {
    const phone = phoneKey(name)
    return phone ? `t:${phone}` : nameKey(name) ? `n:${nameKey(name)}` : null
  }
  for (const r of rows) {
    // the name as exported, and the name the user gave (a phone number named "Ana" matches "Ana")
    for (const k of new Set([keyOf(r.display_name), keyOf(r.name)])) if (k) groups.set(k, [...(groups.get(k) ?? []), r])
  }

  // one suggestion per person against the most present one of the same name, not every pair
  const out = new Map<string, JoinSuggestion>()
  for (const [k, list] of groups) {
    const keys = [...new Set(list.map((r) => r.person_key))].sort((a, b) => (volume.get(b) ?? 0) - (volume.get(a) ?? 0))
    const keep = keys[0]
    for (const join of keys.slice(1)) {
      // two names in one chat are two people as far as the export can tell
      const match = list
        .filter((x) => x.person_key === keep)
        .flatMap((x) => list.filter((y) => y.person_key === join && y.chat_id !== x.chat_id).map((y): [number, number] => (x.participant_id < y.participant_id ? [x.participant_id, y.participant_id] : [y.participant_id, x.participant_id])))
      const pair = match.find((p) => !dismissed.has(p.join('-')))
      // ponytail: turning one pair down hides the suggestion; the user can still join by hand
      if (!pair || match.some((p) => dismissed.has(p.join('-')))) continue
      const id = [keep, join].sort().join('|')
      if (!out.has(id)) out.set(id, { keep, join, reason: k.startsWith('t:') ? 'telefone' : 'nome', pair })
    }
  }
  return [...out.values()]
}

/** What a join changed, so it can be undone exactly. */
export interface JoinUndo {
  moved: { participantId: number; from: number | null }[]
}

/** Makes `join` the same person as `keep`. The user's own participants always stay "you". */
export function joinPeople(db: Db, keepKey: string, joinKey: string): { key: PersonKey; undo: JoinUndo } {
  return db.transaction(() => {
    let keep = identityOf(db, keepKey)
    let join = identityOf(db, joinKey)
    if (!keep || !join) throw new Error('Pessoa não encontrada.')
    if (keep.key === join.key) throw new Error('Já são a mesma pessoa.')
    if (join.isSelf) [keep, join] = [join, keep]

    const before = db.prepare('SELECT person_id FROM participants WHERE id = ?').pluck()
    const moved: JoinUndo['moved'] = []
    let personId: number
    if (keep.key.startsWith('h')) personId = Number(keep.key.slice(1))
    else {
      // a name beats a bare phone number
      const name = phoneKey(keep.name) && !phoneKey(join.name) ? join.name : keep.name
      personId = Number(db.prepare('INSERT INTO people (name) VALUES (?)').run(name).lastInsertRowid)
      moved.push({ participantId: keep.participantIds[0], from: null })
    }
    for (const id of join.participantIds) moved.push({ participantId: id, from: before.get(id) as number | null })
    const link = db.prepare('UPDATE participants SET person_id = ? WHERE id = ?')
    for (const m of moved) link.run(personId, m.participantId)
    return { key: `h${personId}`, undo: { moved } }
  })()
}

export function undoJoin(db: Db, undo: JoinUndo) {
  const link = db.prepare('UPDATE participants SET person_id = ? WHERE id = ?')
  db.transaction(() => undo.moved.forEach((m) => link.run(m.from, m.participantId)))()
}

/** Takes one chat's participant back out of a person. Your own participants are not separable here. */
export function separate(db: Db, participantId: number) {
  const self = db.prepare('SELECT is_self FROM participant_person WHERE participant_id = ?').pluck().get(participantId)
  if (self === undefined) throw new Error('Participante não encontrado.')
  if (self === 1) throw new Error('Você continua sendo você em todas as conversas.')
  db.prepare('UPDATE participants SET person_id = NULL WHERE id = ?').run(participantId)
}

/** Gives a person a name, e.g. a participant who appears only as a phone number. Returns the key. */
export function namePerson(db: Db, key: string, name: string): PersonKey {
  const clean = name.trim()
  if (!clean) throw new Error('O nome não pode ficar vazio.')
  return db.transaction(() => {
    const p = identityOf(db, key)
    if (!p) throw new Error('Pessoa não encontrada.')
    if (p.key.startsWith('h')) {
      db.prepare('UPDATE people SET name = ? WHERE id = ?').run(clean, Number(p.key.slice(1)))
      return p.key
    }
    const id = Number(db.prepare('INSERT INTO people (name) VALUES (?)').run(clean).lastInsertRowid)
    db.prepare('UPDATE participants SET person_id = ? WHERE id = ?').run(id, p.participantIds[0])
    return `h${id}`
  })()
}

export function dismissPair(db: Db, [a, b]: [number, number]) {
  db.prepare('INSERT OR IGNORE INTO person_dismissed (a, b) VALUES (?, ?)').run(Math.min(a, b), Math.max(a, b))
}

export function undismissPair(db: Db, [a, b]: [number, number]) {
  db.prepare('DELETE FROM person_dismissed WHERE a = ? AND b = ?').run(Math.min(a, b), Math.max(a, b))
}
