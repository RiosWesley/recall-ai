// Bump a version to rebuild that index from messages; the old rows stay until replaced.
export const INDEX_VERSION = { fts: 1, chunks: 1, summaries: 2, extract: 2, profile: 1, media: 1 } as const
