// Gold cases: "for this question, this message is a right answer", marked by the user in the app.
// Targets are stored by message identity (the hash the import merge uses), never by row id.
import type { Db } from '../db/open.ts'

export interface EvalCase {
  id: number
  question: string
  createdOn: string
  /** message identities */
  targets: string[]
}

/** Marks messages as right answers to `question`; a question already marked gains the new targets. */
export function addCase(db: Db, question: string, messageIds: number[], today: string): number {
  const q = question.trim()
  const identities = db.prepare('SELECT identity FROM messages WHERE id IN (SELECT value FROM json_each(?))').pluck().all(JSON.stringify(messageIds)) as string[]
  if (!q || !identities.length) throw new Error('pergunta vazia ou mensagem inexistente')
  return db.transaction(() => {
    const id =
      (db.prepare('SELECT id FROM eval_cases WHERE question = ?').pluck().get(q) as number | undefined) ??
      Number(db.prepare('INSERT INTO eval_cases (question, created_on) VALUES (?, ?)').run(q, today).lastInsertRowid)
    const add = db.prepare('INSERT OR IGNORE INTO eval_case_targets (case_id, identity) VALUES (?, ?)')
    for (const identity of identities) add.run(id, identity)
    return id
  })()
}

export function listCases(db: Db): EvalCase[] {
  const rows = db
    .prepare(
      `SELECT c.id, c.question, c.created_on AS createdOn, json_group_array(t.identity) AS targets
       FROM eval_cases c JOIN eval_case_targets t ON t.case_id = c.id GROUP BY c.id ORDER BY c.id`,
    )
    .all() as (Omit<EvalCase, 'targets'> & { targets: string })[]
  return rows.map((r) => ({ ...r, targets: JSON.parse(r.targets) }))
}

export const deleteCase = (db: Db, id: number) => void db.prepare('DELETE FROM eval_cases WHERE id = ?').run(id)

/** Message ids holding these identities now, in any chat. Empty when the messages are gone. */
export function resolveTargets(db: Db, identities: string[]): number[] {
  return db.prepare('SELECT id FROM messages WHERE identity IN (SELECT value FROM json_each(?))').pluck().all(JSON.stringify(identities)) as number[]
}
