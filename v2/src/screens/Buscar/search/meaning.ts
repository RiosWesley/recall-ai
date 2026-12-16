// Hand-authored stand-in for the semantic index: for a few demo topics, the
// messages that talk about it without using the query's words. Every id is a
// real fixture message. In the app this comes from local embeddings.

export interface MeaningHit {
  id: string
  /** why it matched, shown under the result */
  why: string
}

interface Topic {
  /** normalised query terms that call this topic (any one is enough) */
  triggers: string[]
  hits: MeaningHit[]
}

export const topics: Topic[] = [
  {
    triggers: ['receita', 'receitas', 'ingrediente', 'ingredientes', 'cozinhar'],
    hits: [
      { id: 'fam-12', why: 'Lista ingredientes e modo de preparo' },
      { id: 'fam-13', why: 'Continua o modo de preparo: forno e tempo' },
    ],
  },
  {
    triggers: ['camarao', 'alergia', 'alergico', 'frutos'],
    hits: [
      { id: 'thi-08', why: 'Thiago conta que é alérgico a camarão' },
      { id: 'thi-10', why: 'Fala da gravidade da alergia do Thiago' },
      { id: 'thi-09', why: 'Pergunta sobre a alergia' },
      { id: 'thi-38', why: 'Responde que continua sem comer' },
    ],
  },
  {
    triggers: ['mudanca', 'mudar', 'morar', 'apartamento', 'ape'],
    hits: [
      { id: 'fam-23', why: 'Conta que assinou o contrato do apê novo' },
      { id: 'thi-21', why: 'Thiago propõe morarem juntos' },
      { id: 'jor-10', why: 'Avisa o proprietário de que o Thiago vai morar junto' },
      { id: 'ped-12', why: 'Pedro e a Lívia vão morar juntos' },
      { id: 'tur-24', why: 'Larissa chega ao apê novo em Lisboa' },
    ],
  },
  {
    triggers: ['aluguel', 'contrato', 'reajuste'],
    hits: [
      { id: 'jor-03', why: 'Regra de reajuste do aluguel' },
      { id: 'jor-14', why: 'Débito automático com o valor novo' },
      { id: 'fam-25', why: 'Fala da multa por sair antes do prazo' },
    ],
  },
  {
    triggers: ['bebe', 'gravidez', 'gravida', 'sobrinho'],
    hits: [
      { id: 'ped-15', why: 'Pedro conta da gravidez da Lívia, primeiro para você' },
      { id: 'fam-36', why: 'Pedro anuncia a gravidez para a família' },
      { id: 'fam-37', why: 'Helena reage à notícia: vai ser avó' },
      { id: 'fam-40', why: 'Pedro conta que é menino, Tomás' },
      { id: 'ped-18', why: 'Pedro convida você para madrinha' },
      { id: 'ped-21', why: 'Você mandou o berço' },
    ],
  },
  {
    triggers: ['lesao', 'machucado', 'dor', 'canelite', 'cirurgia'],
    hits: [
      { id: 'cor-13', why: 'Orientação da treinadora sobre a dor' },
      { id: 'cor-14', why: 'Diagnóstico e pausa de três semanas' },
      { id: 'fam-28', why: 'Recuperação da cirurgia do joelho do Roberto' },
    ],
  },
  {
    triggers: ['pressao', 'cardiologista', 'remedio'],
    hits: [
      { id: 'fam-09', why: 'Você pede as medidas da semana' },
      { id: 'fam-45', why: 'Helena conta que ele voltou a caminhar' },
    ],
  },
  {
    triggers: ['gato', 'bolacha', 'gatinho'],
    hits: [
      { id: 'jor-16', why: 'Pede ao porteiro para ver o gato na viagem' },
      { id: 'thi-28', why: 'O Bolacha derrubou o vaso' },
    ],
  },
]

/** Meaning hits for a set of query terms, in topic order, without duplicates. */
export function meaningHits(qTerms: string[]): MeaningHit[] {
  const seen = new Set<string>()
  const out: MeaningHit[] = []
  for (const t of topics) {
    if (!t.triggers.some((tr) => qTerms.includes(tr))) continue
    for (const h of t.hits) if (!seen.has(h.id)) (seen.add(h.id), out.push(h))
  }
  return out
}
