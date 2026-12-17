const number = new Intl.NumberFormat('pt-BR')
const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const longMonth = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const asDate = (iso: string) => new Date(`${iso.slice(0, 7)}-${iso.length >= 10 ? iso.slice(8, 10) : '01'}T12:00:00Z`)

/** "17.675 mensagens": thousands grouped the Brazilian way */
export const countOf = (n: number, one: string, many: string) => `${number.format(n)} ${n === 1 ? one : many}`
/** "mar. 2025" from 'YYYY-MM' or a full date */
export const monthLabel = (iso: string) => monthFmt.format(asDate(iso)).replace(' de ', ' ')
/** "dez" */
export const monthAbbr = (iso: string) => shortMonth.format(asDate(iso)).replace('.', '')
/** "setembro de 2023" */
export const monthLong = (iso: string) => longMonth.format(asDate(iso))
