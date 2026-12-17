import type { Message } from '../../../data/directory'
import type { UiFact } from '../../../../../shared/api.ts'

export interface ShownFact extends UiFact {
  evidence: Message[]
}

/** The order subjects are read in: what a person does first, what they own and like last. */
const ORDER = ['trabalho', 'estudo', 'projeto', 'dinheiro', 'relacionamento', 'familia', 'saude', 'moradia', 'posse', 'plano', 'contato', 'gosto', 'outro']
const LABELS: Record<string, string> = {
  trabalho: 'Trabalho',
  estudo: 'Estudo',
  projeto: 'Projetos',
  dinheiro: 'Dinheiro',
  relacionamento: 'Relacionamentos',
  familia: 'Família',
  saude: 'Saúde',
  moradia: 'Casa',
  posse: 'Coisas',
  plano: 'Planos',
  contato: 'Contato',
  gosto: 'Gostos',
  outro: 'Outros',
}

export const categoryLabel = (category: string) => LABELS[category] ?? LABELS.outro

/** A fact with no surviving source message is not shown at all. */
export const withEvidence = (facts: UiFact[], messages: Map<string, Message>): ShownFact[] =>
  facts.map((f) => ({ ...f, evidence: f.messageIds.flatMap((id) => messages.get(id) ?? []) })).filter((f) => f.evidence.length)

/** What still holds, by subject (newest first inside each), and what a later fact replaced. */
export function arrange(facts: ShownFact[]) {
  const current = facts.filter((f) => !f.replacedBy)
  const groups = [...Map.groupBy(current, (f) => (ORDER.includes(f.category) ? f.category : 'outro'))].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))
  return { groups, past: facts.filter((f) => f.replacedBy) }
}

/** Facts in the order given, cut into runs of the same year ('' when a fact has no date). */
export function byYear<F extends Pick<UiFact, 'at'>>(facts: F[]): [string, F[]][] {
  const runs: [string, F[]][] = []
  for (const f of facts) {
    const year = f.at?.slice(0, 4) ?? ''
    const last = runs.at(-1)
    if (last && last[0] === year) last[1].push(f)
    else runs.push([year, [f]])
  }
  return runs
}
