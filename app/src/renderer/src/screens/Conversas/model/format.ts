// Formatters the shared lib/format.ts does not have.
const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const shortMonthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' })

/** "sábado, 16 de março de 2024" */
export const formatDay = (iso: string) => dayFmt.format(new Date(iso))
export const formatTime = (iso: string) => timeFmt.format(new Date(iso))
/** "mar. 2024" */
export const formatShortMonth = (iso: string) => shortMonthFmt.format(new Date(`${iso.slice(0, 7)}-15T12:00:00`)).replace(' de ', ' ')

/** "fev. 2024 a dez. 2026", or one month when both fall in it */
export const formatSpan = (a: string, b: string) => (a.slice(0, 7) === b.slice(0, 7) ? formatShortMonth(a) : `${formatShortMonth(a)} a ${formatShortMonth(b)}`)

export const sameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10)

const dFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric' })
const dmFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const dmyFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })
const short = (f: Intl.DateTimeFormat, iso: string) => f.format(new Date(iso)).replace(/ de /g, ' ')
/** "3 fev. 2024", "10 a 14 mar. 2024", "21 jul. a 16 ago. 2025", "28 dez. 2024 a 3 jan. 2025" */
export function formatShortRange(a: string, b: string): string {
  const end = short(dmyFmt, b)
  if (sameDay(a, b)) return end
  if (a.slice(0, 7) === b.slice(0, 7)) return `${short(dFmt, a)} a ${end}`
  return `${short(a.slice(0, 4) === b.slice(0, 4) ? dmFmt : dmyFmt, a)} a ${end}`
}

/** Accent- and case-insensitive text for search. */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
