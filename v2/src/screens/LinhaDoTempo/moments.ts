import { data, messageById, NOW, personById, type Circle, type TimelineEvent } from '../../fixtures/index.ts'
import { formatRelative } from '../../lib/format'

// The fixture timeline plus memories the messages clearly support but the
// fixture does not list. Every id below points at real fixture messages/people.

export type Kind = 'marco' | 'trabalho' | 'conquista' | 'celebracao' | 'saude'

export const kindLabels: Record<Kind, string> = {
  marco: 'Marcos',
  celebracao: 'Celebrações',
  conquista: 'Conquistas',
  trabalho: 'Trabalho',
  saude: 'Saúde',
}

export interface Moment extends TimelineEvent {
  kind: Kind
  /** circles of everyone involved */
  circles: Circle[]
  /** 0..1, from evidence and people counts */
  weight: number
}

const extra: (TimelineEvent & { kind: Kind })[] = [
  { id: 'mo-noivado', kind: 'celebracao', date: '2024-11-03', title: 'A Bruna ficou noiva', summary: 'O Leo pediu no mirante da Serra do Cipó; o anel foi escondido na mochila a trilha inteira.', personIds: ['p-bruna', 'p-leonardo', 'p-larissa'], messageIds: ['tur-14', 'tur-16', 'tur-18'] },
  { id: 'mo-natal', kind: 'marco', date: '2024-12-24', title: 'Thiago conheceu sua família', summary: 'Natal na casa da sua mãe. Ele avisou que comia tudo menos camarão; depois ela não parava de contar que ele lavou a louça.', personIds: ['p-thiago', 'p-helena', 'p-pedro'], messageIds: ['fam-21', 'fam-22', 'thi-16', 'thi-17', 'ped-08'] },
  { id: 'mo-lume', kind: 'trabalho', date: '2025-02-28', title: 'Thiago entrou no Estúdio Lume', summary: 'Começou em 17 de março, remoto e com salário 30% maior. Comemoraram no japonês.', personIds: ['p-thiago'], messageIds: ['thi-18', 'thi-20'] },
  { id: 'mo-formatura', kind: 'conquista', date: '2025-12-11', title: 'A Júlia se formou em enfermagem', summary: 'Colou grau em BH. Você não foi porque o voo foi cancelado.', personIds: ['p-julia', 'p-cida'], messageIds: ['fam-31', 'fam-32', 'fam-33'] },
  { id: 'mo-silvestre', kind: 'conquista', date: '2025-12-31', title: 'São Silvestre debaixo de chuva', summary: '15 km com a Sofia. Você fez em 1h28.', personIds: ['p-sofia'], messageIds: ['cor-19', 'cor-20'] },
  { id: 'mo-dois-anos', kind: 'celebracao', date: '2026-02-10', title: 'Dois anos com o Thiago', summary: 'Jantar no Mocotó, na sexta seguinte.', personIds: ['p-thiago'], messageIds: ['thi-29', 'thi-30'] },
]

const fixtureKinds: Record<string, Kind> = {
  'ev-corrida': 'marco',
  'ev-namoro': 'marco',
  'ev-pagali': 'trabalho',
  'ev-trt': 'conquista',
  'ev-meia': 'conquista',
  'ev-paraty': 'celebracao',
  'ev-ape': 'marco',
  'ev-pix': 'trabalho',
  'ev-joelho': 'saude',
  'ev-juntos': 'marco',
  'ev-bolacha': 'marco',
  'ev-lead': 'trabalho',
  'ev-gravidez': 'celebracao',
  'ev-casamento': 'celebracao',
}

const all = [...data.timeline.map((e) => ({ ...e, kind: fixtureKinds[e.id] })), ...extra]
const maxWeight = Math.max(...all.map((e) => e.messageIds.length + e.personIds.length))

/** Every moment, oldest first. */
export const moments: Moment[] = all
  .map((e) => ({
    ...e,
    circles: [...new Set(e.personIds.map((p) => personById.get(p)!.circle))],
    weight: (e.messageIds.length + e.personIds.length) / maxWeight,
  }))
  .sort((a, b) => a.date.localeCompare(b.date))

export const momentById = new Map(moments.map((m) => [m.id, m]))

// fixture guard: a new fixture event without a kind, or a dangling id, fails loudly in dev
for (const m of moments) {
  console.assert(Boolean(m.kind), `moment ${m.id} has no kind`)
  for (const id of m.messageIds) console.assert(messageById.has(id), `moment ${m.id}: missing message ${id}`)
  for (const id of m.personIds) console.assert(personById.has(id), `moment ${m.id}: missing person ${id}`)
}

/** Relative time by calendar months: 30 mai. is "há 6 meses" on 16 dez.; under a month falls back to days. */
export function ago(iso: string): string {
  const months = (Number(NOW.slice(0, 4)) - Number(iso.slice(0, 4))) * 12 + Number(NOW.slice(5, 7)) - Number(iso.slice(5, 7)) - (Number(NOW.slice(8, 10)) < Number(iso.slice(8, 10)) ? 1 : 0)
  if (months < 1) return formatRelative(iso)
  if (months < 12) return months === 1 ? 'há 1 mês' : `há ${months} meses`
  const years = Math.floor(months / 12)
  return years === 1 ? 'há um ano' : `há ${years} anos`
}
