import type { Message } from '../types.ts'

/** [number, 'YYYY-MM-DD HH:MM', sender short id (without "p-"), text] */
export type Row = [number, string, string, string]

/** Expands compact rows into messages with stable ids like "fam-07". */
export function build(prefix: string, chatId: string, rows: Row[]): Message[] {
  return rows.map(([n, at, sender, text]) => ({
    id: `${prefix}-${String(n).padStart(2, '0')}`,
    chatId,
    senderId: `p-${sender}`,
    at: `${at.replace(' ', 'T')}:00`,
    text,
  }))
}
