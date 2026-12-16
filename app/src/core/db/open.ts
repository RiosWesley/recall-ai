import Database from 'better-sqlite3'
import { migrations, USER_TABLES } from './migrations.ts'

export type Db = Database.Database

const DROPS_USER_DATA = new RegExp(`\\b(DROP\\s+TABLE|DELETE\\s+FROM)\\s+(IF\\s+EXISTS\\s+)?(${USER_TABLES.join('|')})\\b`, 'i')

export function migrate(db: Db) {
  const current = db.pragma('user_version', { simple: true }) as number
  for (let v = current; v < migrations.length; v++) {
    const sql = migrations[v]
    if (DROPS_USER_DATA.test(sql)) throw new Error(`migration ${v + 1} would destroy user data`)
    db.transaction(() => {
      db.exec(sql)
      db.pragma(`user_version = ${v + 1}`)
    })()
  }
}

/** Opens (or creates) the database and brings the schema up to date. ':memory:' for tests. */
export function openDb(path: string): Db {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')
  migrate(db)
  return db
}
