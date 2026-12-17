// Forward-only migrations. Append new entries; never edit or reorder old ones.
// Messages and the tables they hang from are user data and are never dropped:
// the runner refuses any migration that tries. Index tables (fts, chunks, summaries,
// facts, events) are rebuildable from messages and carry a version column.

// engine_usage is spend history and eval_cases are answers the user marked: neither can be rebuilt
export const USER_TABLES = ['chats', 'participants', 'people', 'messages', 'import_runs', 'engine_usage', 'eval_cases', 'eval_case_targets', 'person_dismissed', 'asked', 'media_files', 'mention_links']

export const migrations: string[] = [
  /* 1: source of truth */ `
  CREATE TABLE people (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    is_self INTEGER NOT NULL DEFAULT 0
  );
  CREATE UNIQUE INDEX people_one_self ON people(is_self) WHERE is_self = 1;

  CREATE TABLE chats (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('group', 'direct')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now'))
  );

  -- One row per name as it appears in one chat. Linking a participant to a person
  -- other than "you" happens only when the user confirms it.
  CREATE TABLE participants (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    display_name TEXT NOT NULL,
    person_id INTEGER REFERENCES people(id),
    UNIQUE (chat_id, display_name)
  );

  CREATE TABLE import_runs (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    file_name TEXT NOT NULL,
    file_sha1 TEXT NOT NULL,
    format TEXT NOT NULL,
    imported_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
    total INTEGER NOT NULL,
    added INTEGER NOT NULL,
    already_present INTEGER NOT NULL,
    media_files INTEGER NOT NULL DEFAULT 0,
    -- [{line, text}] lines the parser could not read
    unparsed TEXT NOT NULL DEFAULT '[]'
  );

  -- Immutable. identity = hash of (minute, sender, kind, body, occurrence of that same
  -- message inside the minute), so a re-import finds what is already there and two
  -- identical same-minute messages both survive.
  CREATE TABLE messages (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    identity TEXT NOT NULL,
    at TEXT NOT NULL,            -- wall-clock minute 'YYYY-MM-DDTHH:MM' as exported
    sec INTEGER,                 -- seconds, when the export has them
    ord REAL NOT NULL,           -- order inside the minute
    participant_id INTEGER REFERENCES participants(id),  -- null for system lines
    kind TEXT NOT NULL CHECK (kind IN ('text', 'media', 'system', 'deleted')),
    media_type TEXT,
    body TEXT NOT NULL,
    import_run_id INTEGER NOT NULL REFERENCES import_runs(id),
    UNIQUE (chat_id, identity)
  );
  CREATE INDEX messages_chat_order ON messages(chat_id, at, ord);
  CREATE INDEX messages_at ON messages(at);
  CREATE INDEX messages_participant ON messages(participant_id);

  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  -- Persistent, idempotent work queue. dedupe_key is unique per (kind, scope, version).
  CREATE TABLE jobs (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL,
    dedupe_key TEXT NOT NULL UNIQUE,
    chat_id INTEGER REFERENCES chats(id),
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed', 'paused', 'blocked')),
    progress REAL NOT NULL DEFAULT 0,
    done_units INTEGER NOT NULL DEFAULT 0,
    total_units INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now'))
  );
  CREATE INDEX jobs_status ON jobs(status, id);
  `,

  /* 2: rebuildable indexes, all pointing at message ids */ `
  CREATE VIRTUAL TABLE messages_fts USING fts5(body, tokenize = 'unicode61 remove_diacritics 2');

  -- token-bounded windows of consecutive messages in one chat
  CREATE TABLE chunks (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    version INTEGER NOT NULL,
    first_message_id INTEGER NOT NULL REFERENCES messages(id),
    last_message_id INTEGER NOT NULL REFERENCES messages(id),
    message_ids TEXT NOT NULL,   -- JSON array
    text TEXT NOT NULL,
    text_sha1 TEXT NOT NULL,
    UNIQUE (version, chat_id, first_message_id)
  );
  CREATE TABLE embeddings (
    chunk_id INTEGER NOT NULL REFERENCES chunks(id),
    model TEXT NOT NULL,
    dims INTEGER NOT NULL,
    text_sha1 TEXT NOT NULL,     -- the chunk text this vector was made from
    vector BLOB NOT NULL,        -- float32
    PRIMARY KEY (chunk_id, model, dims)
  );

  CREATE TABLE summaries (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    period TEXT NOT NULL,        -- 'YYYY-MM'
    version INTEGER NOT NULL,
    model TEXT NOT NULL,
    input_sha1 TEXT NOT NULL,    -- messages the summary was made from
    text TEXT NOT NULL,
    source_message_ids TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
    UNIQUE (chat_id, period, version)
  );

  CREATE TABLE facts (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    participant_id INTEGER REFERENCES participants(id),
    period TEXT NOT NULL,
    version INTEGER NOT NULL,
    model TEXT NOT NULL,
    text TEXT NOT NULL,
    source_message_ids TEXT NOT NULL
  );
  CREATE INDEX facts_scope ON facts(chat_id, period, version);

  CREATE TABLE events (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    period TEXT NOT NULL,
    version INTEGER NOT NULL,
    model TEXT NOT NULL,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    source_message_ids TEXT NOT NULL
  );
  CREATE INDEX events_scope ON events(chat_id, period, version);

  -- which (chat, period) went through extraction, so empty results are not redone
  CREATE TABLE extraction_runs (
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    period TEXT NOT NULL,
    version INTEGER NOT NULL,
    input_sha1 TEXT NOT NULL,
    PRIMARY KEY (chat_id, period, version)
  );
  `,

  /* 3: what each paid engine call cost, priced when it was made and never recomputed */ `
  CREATE TABLE engine_usage (
    id INTEGER PRIMARY KEY,
    at TEXT NOT NULL,            -- ISO UTC, 'YYYY-MM-DDTHH:MM:SS.sssZ'
    purpose TEXT NOT NULL,       -- indexacao, busca, resumo, extracao, resposta, teste
    model TEXT NOT NULL,
    input_tokens INTEGER,        -- null when the response carried no usage
    output_tokens INTEGER,       -- includes thinking tokens, billed at the output rate
    cost_usd REAL                -- null when the tokens or the model's price are unknown
  );
  CREATE INDEX engine_usage_at ON engine_usage(at);
  `,

  /* 4: gold cases for measuring search on the user's own chats (eval/real.ts) */ `
  -- AUTOINCREMENT: a deleted case's id is never handed to another question, so baselines stay comparable
  CREATE TABLE eval_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL UNIQUE,
    created_on TEXT NOT NULL     -- local 'YYYY-MM-DD'; the eval reads dates in the question from this day
  );
  -- the right messages, by messages.identity: unlike messages.id it survives deleting and re-importing a chat
  CREATE TABLE eval_case_targets (
    case_id INTEGER NOT NULL REFERENCES eval_cases(id) ON DELETE CASCADE,
    identity TEXT NOT NULL,
    PRIMARY KEY (case_id, identity)
  );
  `,
  /* 5: one person across chats, only by the user's confirmation; Perguntar history */ `
  -- "são pessoas diferentes": a suggested pair the user turned down, by participant (a < b)
  CREATE TABLE person_dismissed (
    a INTEGER NOT NULL REFERENCES participants(id),
    b INTEGER NOT NULL REFERENCES participants(id),
    PRIMARY KEY (a, b),
    CHECK (a < b)
  );
  CREATE INDEX participants_person ON participants(person_id);
  CREATE INDEX messages_participant_at ON messages(participant_id, at);

  -- The one place a participant becomes a person: linked participants share 'h<people.id>',
  -- the rest stand alone as 'p<participants.id>'. Every per-person query reads this.
  CREATE VIEW participant_person AS
  SELECT p.id AS participant_id, p.chat_id, p.display_name,
    CASE WHEN p.person_id IS NULL THEN 'p' || p.id ELSE 'h' || p.person_id END AS person_key,
    COALESCE(x.name, p.display_name) AS name,
    COALESCE(x.is_self, 0) AS is_self
  FROM participants p LEFT JOIN people x ON x.id = p.person_id;

  -- questions asked in Perguntar and the answer shown, citations as message ids
  CREATE TABLE asked (
    id INTEGER PRIMARY KEY,
    question TEXT NOT NULL UNIQUE,
    asked_at TEXT NOT NULL,      -- ISO UTC
    answer TEXT NOT NULL         -- JSON, the UiAnswer
  );
  `,
  /* 6: facts carry a date, a category and may be about someone only mentioned; profiles and fact links */ `
  ALTER TABLE facts ADD COLUMN at TEXT;              -- 'YYYY-MM-DD' of the earliest source message: when it was said
  ALTER TABLE facts ADD COLUMN category TEXT;        -- trabalho, estudo, dinheiro, ... (enrichment.ts)
  ALTER TABLE facts ADD COLUMN importance INTEGER;   -- 3 life-relevant, 2 useful, 1 minor
  ALTER TABLE facts ADD COLUMN subject TEXT;         -- the name, when the fact is about someone who is not a participant
  ALTER TABLE events ADD COLUMN importance INTEGER;
  ALTER TABLE events ADD COLUMN people TEXT;         -- JSON array of names involved, as written in the chat

  -- How a person's facts relate over time, rebuilt by the 'profile' job. Not user data.
  -- kind 'replaced': other_id is the later fact that made this one no longer current.
  -- kind 'repeat': other_id is the fact that already says the same; this one is hidden.
  -- kind 'doubt': the fact clashes with everything else about the person (a joke read as fact); hidden, other_id is itself.
  CREATE TABLE fact_links (
    fact_id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL,
    other_id INTEGER NOT NULL
  );
  -- One short text about who a person is, with the facts it rests on.
  -- entity: a person key ('h3', 'p12') or 'n:<normalised name>' for someone only mentioned.
  CREATE TABLE profiles (
    entity TEXT PRIMARY KEY,
    version INTEGER NOT NULL,
    model TEXT NOT NULL,
    input_sha1 TEXT NOT NULL,
    text TEXT NOT NULL,
    fact_ids TEXT NOT NULL
  );
  `,
  /* 7: meaning vectors of facts and events, so a question finds what was noted, not only what was typed */ `
  CREATE TABLE memory_vectors (
    kind TEXT NOT NULL,          -- 'fact' or 'event'
    item_id INTEGER NOT NULL,
    model TEXT NOT NULL,
    dims INTEGER NOT NULL,
    vector BLOB NOT NULL,
    PRIMARY KEY (kind, item_id)
  );
  `,
  /* 8: the name the facts give to a contact saved only as a number; a suggestion, never applied alone */ `
  ALTER TABLE profiles ADD COLUMN name_hint TEXT;
  `,
  /* 9: media files kept with their message, and the text read from them (src/core/media) */ `
  -- The file a media message carried, stored once per content under <user data>/midia (store.ts).
  -- sha256 is null when the file was not kept (skipped says why: too large, unreadable).
  CREATE TABLE media_files (
    message_id INTEGER PRIMARY KEY REFERENCES messages(id),
    sha256 TEXT,
    ext TEXT NOT NULL,
    size INTEGER NOT NULL,
    source TEXT NOT NULL,        -- 'export' or 'whatsapp'
    skipped TEXT,                -- 'grande', 'erro'
    added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now'))
  );
  CREATE INDEX media_files_sha ON media_files(sha256);

  -- What a model read from a media file: a transcription or a description. Rebuildable (costs calls).
  -- text is null while the reading failed; attempts counts the failures.
  CREATE TABLE media_texts (
    message_id INTEGER PRIMARY KEY REFERENCES messages(id),
    sha256 TEXT NOT NULL,        -- the file it was read from
    kind TEXT NOT NULL,          -- 'transcricao' (audio) or 'descricao' (image, video)
    version INTEGER NOT NULL,
    model TEXT NOT NULL,
    text TEXT,
    error TEXT,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now'))
  );
  `,
  /* 10: who a name mentioned in one chat is, as the user answered (src/core/people/mentions.ts) */ `
  -- One answer per (chat, normalised mentioned name). Facts are rebuilt, names stay: the answer
  -- survives reprocessing and re-importing. People are kept by participant, which joins never replace.
  -- answer 'mesma': the mention is the person of participant_id; 'outra': none of rejected (JSON
  -- participant ids) is it; 'nao-sei': asked and left open, so it is not asked again on its own.
  CREATE TABLE mention_links (
    chat_id INTEGER NOT NULL REFERENCES chats(id),
    name_key TEXT NOT NULL,
    answer TEXT NOT NULL CHECK (answer IN ('mesma', 'outra', 'nao-sei')),
    participant_id INTEGER REFERENCES participants(id),
    rejected TEXT NOT NULL DEFAULT '[]',
    decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
    PRIMARY KEY (chat_id, name_key)
  );
  `,
]
