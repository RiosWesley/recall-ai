// Bump a version to rebuild that index from messages; the old rows stay until replaced.
// extract 3 and profile 2: facts, events and bios in the standard of docs/fatos-e-bios.md.
export const INDEX_VERSION = { fts: 1, chunks: 1, summaries: 2, extract: 3, profile: 2, media: 1 } as const

/**
 * The oldest extraction version whose notes are carried to the current one by the standardising pass
 * (rewritten from their text, src/core/indexing/carry.ts) instead of reading the chat again, for the
 * pieces whose messages did not change. A bump that must re-read the chats (a prompt that finds more)
 * raises this to the new version.
 */
export const CARRY_FROM = { extract: 2 } as const
