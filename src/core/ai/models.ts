// Every model id the app uses, in one place. Checked against the Gemini docs
// (aistudio.google.com/docs/models and /embeddings) on 2026-12-16.
export const GEMINI = {
  /** answers in Perguntar */
  answer: 'gemini-3.8-flash',
  /** facts, events and profiles. Measured with eval/score.ts: the lite tier found a third of what this one finds */
  extract: 'gemini-3.8-flash',
  /** monthly summaries (high volume, cheaper tier) */
  enrich: 'gemini-3.5-flash-lite',
  embed: 'gemini-embedding-2',
  /** 768 is one of the recommended sizes; gemini-embedding-2 normalises truncated vectors itself */
  embedDims: 768,
} as const

/**
 * Audio, images and videos (eval/media.ts). Flash-Lite charges audio and video at the text price,
 * less than half of what Flash costs per minute of voice notes.
 */
export const GEMINI_MEDIA = 'gemini-3.5-flash-lite'

/**
 * How long the answer model thinks before writing. Measured on real chats: the default waits about
 * 14 s before the first word of a long answer, "low" about 1.5 s.
 */
export const ANSWER_THINKING = process.env.RECALL_ANSWER_THINKING || 'low'
