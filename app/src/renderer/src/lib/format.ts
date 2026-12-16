
const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })
const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

// date-only strings ("2026-04-30") parse as UTC midnight; pin them to local noon
const toDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)

/** "14 de mar. de 2024" -> "14 mar. 2024" */
export const formatDate = (iso: string) => dateFmt.format(toDate(iso)).replace(/ de /g, ' ')
export const formatMonth = (iso: string) => monthFmt.format(toDate(iso)).replace(' de ', ' ')
export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${timeFmt.format(new Date(iso))}`

export function formatRelative(iso: string): string {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)
  if (days <= 0) return 'hoje'
  if (days === 1) return 'ontem'
  if (days < 30) return `há ${days} dias`
  const months = Math.floor(days / 30.4)
  if (months < 12) return months === 1 ? 'há 1 mês' : `há ${months} meses`
  const years = Math.floor(months / 12)
  return years === 1 ? 'há 1 ano' : `há ${years} anos`
}

export const firstName = (name: string) => name.split(' ')[0]
/** first name, or the whole thing when the name is only a phone number */
export const shortName = (name: string) => (/^[\d\s+()\-\u00a0\u200e\u200f\u202a-\u202e]+$/.test(name) ? name : firstName(name))
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
