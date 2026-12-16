// Every model id the app uses, in one place. Checked against the Gemini docs
// (aistudio.google.com/docs/models and /embeddings) on 2026-12-16.
export const GEMINI = {
  /** answers in Perguntar */
  answer: 'gemini-3.8-flash',
  /** offline enrichment: summaries, facts, events (high volume, cheaper tier) */
  enrich: 'gemini-3.5-flash-lite',
  embed: 'gemini-embedding-2',
  /** 768 is one of the recommended sizes; gemini-embedding-2 normalises truncated vectors itself */
  embedDims: 768,
} as const
