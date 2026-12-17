import type { Purpose, UsageSummary } from '../../../../../../shared/api.ts'

/** keyed by purpose; a kind of work added later shows its id until it gets a name here */
export const LABELS: Record<string, string> = {
  indexacao: 'Indexação',
  busca: 'Busca',
  resumo: 'Resumos',
  extracao: 'Fatos e acontecimentos',
  perfil: 'Perfis das pessoas',
  resposta: 'Respostas',
  teste: 'Teste de conexão',
  avaliacao: 'Avaliação da busca',
  midia: 'Áudios, imagens e vídeos',
}

const intFmt = new Intl.NumberFormat('pt-BR')
export const int = (n: number) => intFmt.format(n)

// embeddings cost fractions of a cent: four places, so values line up
const usdFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 })
// a few search embeddings round to zero; never show spend as nothing
export const usd = (v: number) => (v > 0 && v < 0.00005 ? `< ${usdFmt.format(0.0001)}` : usdFmt.format(v))

const axisFmt = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 2 })
/** axis labels: dollars without the sign (the total above says US$), two significant digits */
export const axisUsd = (v: number) => axisFmt.format(v)

/** "—" when nothing is known, "≥" when some calls are missing from the sum. */
export const known = (value: string, missing: number, calls: number) => (missing === calls ? '—' : missing ? `≥ ${value}` : value)

/**
 * Colours from the orb families, deepest for the costliest kind of work, soft tones for the rest.
 * Keyed by purpose so the chart, the split bar and the list agree.
 */
const STEPS = ['var(--fam-fjord-3)', 'var(--fam-iris-2)', 'var(--fam-pine-2)', 'var(--fam-clay-2)', 'var(--fam-amber-2)', 'var(--fam-matcha-2)']
export function colorsOf(u: UsageSummary): Map<Purpose, string> {
  return new Map(u.byPurpose.map((r, i) => [r.purpose, STEPS[Math.min(i, STEPS.length - 1)]]))
}

const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
/** '2026-12-03' -> '3 dez' */
export const formatDay = (day: string) => dayFmt.format(new Date(`${day}T12:00:00`)).replace(/ de /g, ' ').replace('.', '')

export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Every local day from `from` to `to`, inclusive. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (const d = new Date(`${from}T12:00:00`); localDay(d) <= to; d.setDate(d.getDate() + 1)) out.push(localDay(d))
  return out
}
