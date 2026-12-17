// Someone talked about in one chat is often a person from another chat. A mention is theirs only
// when its name is exactly the name of one person (or the name suggested for a contact saved as a
// number): two people called the same stay apart until the user joins them.
import type { Db } from '../db/open.ts'
import { nameKey } from './joins.ts'

/** normalised mentioned name -> key of the one person it names */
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
