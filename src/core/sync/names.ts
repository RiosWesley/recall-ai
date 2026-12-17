// Comparing names and phone numbers the way they appear in exports and in WhatsApp's address book.
import { norm } from '../text.ts'

/** Case, accents, invisible marks, the "~" WhatsApp puts before unsaved names, and spacing do not count. */
export const normName = (s: string | null | undefined) =>
  norm((s ?? '').replace(/[‎‏‪-‮⁦-⁩﻿]/g, ''))
    .replace(/^~\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()

/** A display name that is only a phone number, as exports show contacts that are not saved. */
export const looksLikePhone = (s: string) => /^\+?[\d\s().-]{8,}$/.test(s.trim()) && digits(s).length >= 8

const digits = (s: string) => s.replace(/\D/g, '')

/**
 * One key per phone number. Brazilian mobiles gained a leading 9 in 2012-2016 and WhatsApp ids of
 * older accounts still lack it, so "+55 11 98765-4321" and "551187654321" are the same number.
 */
export function phoneKey(s: string | null | undefined): string | null {
  if (!s) return null
  const d = digits(s)
  if (d.length < 8) return null
  if (d.length === 13 && d.startsWith('55') && d[4] === '9') return d.slice(0, 4) + d.slice(5)
  return d
}

export const samePhone = (a: string | null | undefined, b: string | null | undefined) => {
  const ka = phoneKey(a)
  return ka !== null && ka === phoneKey(b)
}

/** How an Android export writes a number that is not in the address book: "+55 11 98765-4321". */
export function formatPhone(raw: string): string {
  const d = digits(raw)
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) {
    const local = d.slice(4)
    const cut = local.length - 4
    return `+55 ${d.slice(2, 4)} ${local.slice(0, cut)}-${local.slice(cut)}`
  }
  return `+${d}`
}
