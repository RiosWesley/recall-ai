import type { UiEvent } from '../../../../shared/api.ts'
import { formatRelative } from '../../lib/format'
import { familyOf } from '../../components/PersonOrb/PersonOrb'
import { USER_FAMILY, type Family } from '../../components/Orb/families'

// Moments are the stored events as they are: title, summary and date from extraction,
// people from who wrote the source messages. Nothing here is written by the app.

export interface Moment extends UiEvent {
  /** 0..1, from evidence and people counts */
  weight: number
}

/** Events with existing evidence, oldest first, weighted for size on the axis. */
export function toMoments(events: UiEvent[]): Moment[] {
  // relative to this archive: the best-evidenced moments are largest, a flat archive stays small
  const n = (e: UiEvent) => e.messageIds.length + e.personIds.length
  const min = Math.min(...events.map(n))
  const max = Math.max(...events.map(n))
  return events.map((e) => ({ ...e, weight: max > min ? (n(e) - min) / (max - min) : 0.3 }))
}

/** Relative time by calendar months: 30 mai. is "há 6 meses" on 16 dez.; under a month falls back to days. */
export function ago(iso: string, today: string): string {
  const months = (Number(today.slice(0, 4)) - Number(iso.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(iso.slice(5, 7)) - (Number(today.slice(8, 10)) < Number(iso.slice(8, 10)) ? 1 : 0)
  if (months < 1) return formatRelative(iso)
  if (months < 12) return months === 1 ? 'há 1 mês' : `há ${months} meses`
  const years = Math.floor(months / 12)
  return years === 1 ? 'há um ano' : `há ${years} anos`
}

/** A moment takes the colour of the first person in it; one only you wrote about takes yours. */
export const momentFamily = (m: Pick<UiEvent, 'personIds'>): Family => (m.personIds[0] ? familyOf(m.personIds[0]) : USER_FAMILY)
