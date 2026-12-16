// Perguntar's history: each question once, with the answer and citations it last got.
import type { Db } from '../db/open.ts'

export interface Asked<A> {
  question: string
  askedAt: string
  answer: A
}

export function saveAsked<A>(db: Db, question: string, answer: A, askedAt = new Date().toISOString()) {
  db.prepare('INSERT INTO asked (question, asked_at, answer) VALUES (?, ?, ?) ON CONFLICT (question) DO UPDATE SET asked_at = excluded.asked_at, answer = excluded.answer').run(
    question,
    askedAt,
    JSON.stringify(answer),
  )
}

/** Newest first. */
export function listAsked<A>(db: Db, limit = 200): Asked<A>[] {
  return (db.prepare('SELECT question, asked_at, answer FROM asked ORDER BY asked_at DESC LIMIT ?').all(limit) as { question: string; asked_at: string; answer: string }[]).map((r) => ({
    question: r.question,
    askedAt: r.asked_at,
    answer: JSON.parse(r.answer) as A,
  }))
}
