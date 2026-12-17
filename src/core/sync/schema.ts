// Tables of the WhatsApp connection. Kept apart from the app's numbered migrations so the
// connection can evolve on its own: every statement is idempotent and runs on each start.
// Messages brought by the connection live in the ordinary `messages` table; these tables only
// say where they came from and how WhatsApp ids map onto Recall's chats and participants.
import type { Db } from '../db/open.ts'

const SYNC_SCHEMA_VERSION = 2

const statements: string[] = [
  /* 1 */ `
  -- What WhatsApp reported about each conversation. Only metadata: no message is stored for a chat
  -- the user did not choose. chat_id is the Recall chat it merges into, set when it is chosen.
  CREATE TABLE IF NOT EXISTS sync_chats (
    jid TEXT PRIMARY KEY,
    name TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('group', 'direct')),
    last_at INTEGER,               -- unix seconds of the last activity WhatsApp reported
    selected INTEGER NOT NULL DEFAULT 0,
    chat_id INTEGER REFERENCES chats(id),
    match_reason TEXT,             -- why it merged where it did (match.ts)
    photo_path TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS sync_chats_chat ON sync_chats(chat_id) WHERE chat_id IS NOT NULL;

  -- Address book as WhatsApp gives it: the saved name, the name the person chose, and both ids
  -- (phone-number jid and the newer privacy id, "lid") when known.
  CREATE TABLE IF NOT EXISTS sync_contacts (
    jid TEXT PRIMARY KEY,          -- phone jid when known, else the lid
    lid TEXT UNIQUE,
    name TEXT,
    notify TEXT,
    photo_path TEXT,
    photo_checked_at INTEGER       -- unix seconds
  );

  -- Who a WhatsApp sender is inside one Recall chat, decided once and then kept.
  CREATE TABLE IF NOT EXISTS sync_participants (
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    jid TEXT NOT NULL,
    participant_id INTEGER NOT NULL REFERENCES participants(id),
    PRIMARY KEY (chat_id, jid)
  );

  -- Every WhatsApp message already accounted for, with the stored message it is (inserted by the
  -- connection, or found among the ones imported from a file).
  CREATE TABLE IF NOT EXISTS sync_messages (
    chat_jid TEXT NOT NULL,
    wa_id TEXT NOT NULL,
    message_id INTEGER NOT NULL REFERENCES messages(id),
    PRIMARY KEY (chat_jid, wa_id)
  );
  CREATE INDEX IF NOT EXISTS sync_messages_message ON sync_messages(message_id);

  -- One row per sync pass: when, what came in, and what went wrong.
  CREATE TABLE IF NOT EXISTS sync_runs (
    id INTEGER PRIMARY KEY,
    trigger TEXT NOT NULL,         -- abertura, periodica, manual, conexao
    started_at TEXT NOT NULL,      -- ISO UTC
    finished_at TEXT,
    added INTEGER NOT NULL DEFAULT 0,
    merged INTEGER NOT NULL DEFAULT 0,   -- messages already there from a file
    chats INTEGER NOT NULL DEFAULT 0,
    error TEXT
  );
  `,
  /* 2 */ `
  -- Media files WhatsApp announced for stored messages, waiting to be downloaded (mediaDownload.ts).
  -- payload is what the downloader needs (key, URL, decryption key), never the file itself.
  CREATE TABLE IF NOT EXISTS sync_media (
    message_id INTEGER PRIMARY KEY REFERENCES messages(id),
    payload TEXT NOT NULL,
    ext TEXT NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    tries INTEGER NOT NULL DEFAULT 0,
    error TEXT
  );
  `,
]

export function ensureSyncSchema(db: Db) {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'sync.schema'").pluck().get() as string | undefined
  const current = row ? Number(row) : 0
  for (let v = current; v < SYNC_SCHEMA_VERSION; v++) {
    db.transaction(() => {
      db.exec(statements[v])
      db.prepare("INSERT INTO settings (key, value) VALUES ('sync.schema', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(String(v + 1))
    })()
  }
}

export const getSetting = (db: Db, key: string) => db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(key) as string | undefined

export function setSetting(db: Db, key: string, value: string | null) {
  if (value === null) db.prepare('DELETE FROM settings WHERE key = ?').run(key)
  else db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, value)
}
