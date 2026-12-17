// Prompts of the standard (docs/fatos-e-bios.md): the bio of a person, and the pass that brings notes
// written by an older prompt to the standard without reading the chat again.
// Changing one means bumping INDEX_VERSION.profile or INDEX_VERSION.extract.
import { CATEGORIES } from './enrichment.ts'

/** The written standard of a fact (docs/fatos-e-bios.md), as the standardising pass asks for it. */
const FACT_STANDARD = `- Uma frase por fato, completa sozinha, que começa pelo nome de quem é o fato ("Ana começou o estágio na Tux.", "Bruno recebeu R$ 1.200 do freela.") e termina em ponto, com no máximo 30 palavras. Duas informações independentes são dois fatos; os detalhes de uma mesma informação (valor, lugar, com quem, por quê) ficam na mesma frase.
- Presente para o que vale naquele momento ("Ana trabalha na Tux como designer."); passado para o que aconteceu ("Ana saiu da Tux e passou a trabalhar como PJ na Inovatech.").
- Plano ou intenção é da categoria "plano" e diz isso logo depois do nome ("Ana planeja...", "Bruno pensa em...", "Carla quer...").
- Datas como "12/03/2025" ou "março de 2025"; "ontem", "amanhã" ou "sexta" ficam como estão, porque o dia não se sabe sem a conversa.
- Valores com unidade e espaço depois do símbolo ("R$ 750 por mês").`

export interface BioSubject {
  /** how the bio calls the person ('Ana') */
  name: string
  role: 'self' | 'participant' | 'mentioned'
  /** how the bio calls the person who exported the chats, when known */
  self: string | null
  /** the person is saved only as a phone number */
  numberOnly: boolean
}

const BIO_RULES = `Regras:
- Português do Brasil com acentuação correta, em terceira pessoa, chamando cada pessoa pelo primeiro nome. A primeira frase começa pelo nome; as seguintes começam pelo verbo ou pelo nome, nunca por "ele" ou "ela". Nunca use "você" nem "eu".
- No máximo 60 palavras no total. Presente para o que vale hoje; passado só para contar de onde vem a relação. Datas como "março de 2025".
- Fique no que pesa na vida: trabalho, estudo, projetos, relacionamento, onde mora, planos sérios. Deixe de fora miudezas (compras pequenas, um comentário solto, o que foi dito por último só por ser recente).
- Quando fatos de datas diferentes se contradizem, vale o mais recente.
- O que vier em "Já mudou" não vale mais: use só para contar, no passado, de onde vem a relação.
- Use só os fatos da lista. Não invente, não elogie, e não comente o que falta ("os registros não mostram...").
- Em "fact_ids", os ids dos fatos usados.`

const NAME_RULE = `\n- Essa pessoa está salva só pelo número. Se os fatos dizem com clareza como ela se chama, escreva o texto usando o nome e ponha o nome em "name"; se não dizem, deixe "name" vazio e chame de "essa pessoa".`

/** The bio of one person, in the fixed order of the standard. */
export function bioSystem(p: BioSubject): string {
  if (p.role === 'self')
    return `Você recebe fatos anotados sobre ${p.name}, que exportou as conversas de WhatsApp, em ordem de tempo. Escreva de 2 a 3 frases sobre como está a vida de ${p.name} hoje, nesta ordem: o que faz (trabalho, estudo, projeto principal); depois relacionamento, família e onde mora, se os fatos dizem; por fim um plano sério em andamento, se houver.\n${BIO_RULES}`
  const owner = p.self ?? 'quem exportou as conversas'
  return `Você recebe fatos anotados sobre ${p.name}, em ordem de tempo, tirados das conversas de WhatsApp de ${owner}. Escreva de 2 a 3 frases, nesta ordem: primeiro quem ${p.name} é para ${owner}, olhando a relação inteira e não só o assunto mais recente (amigo, colega de faculdade, chefe, professor; de onde se conhecem, o que fazem ou fizeram juntos); depois o que ${p.name} faz hoje (trabalho, estudo, projeto); por fim, se houver, o que mais pesa agora na vida de ${p.name} (relacionamento, mudança, plano sério).\n${BIO_RULES}${p.numberOnly ? NAME_RULE : ''}`
}

/** Rewrites stored facts and events in the standard form, item by item, without changing what they say. */
export const standardizeSystem = (self: string | null) => `Você padroniza anotações já tiradas de uma conversa de WhatsApp, em português do Brasil, sem ver a conversa. Reescreva cada item no padrão abaixo sem acrescentar, tirar ou mudar nenhuma informação: os mesmos nomes, valores, datas e sentido. Se o item já está no padrão, devolva igual.
Escreva em terceira pessoa, chamando cada pessoa pelo primeiro nome com inicial maiúscula${self ? `. ${self} é quem exportou a conversa: onde o texto diz "você", "seu" ou "sua" falando dessa pessoa, use o nome ${self}` : ''}; nunca use "você", "eu", "ele" ou "ela" no lugar de um nome.

FATOS (linhas "F<id> | sobre: <nome> | <categoria> | <texto>"):
${FACT_STANDARD}
- Em "category", a categoria que descreve o fato: ${CATEGORIES.join(', ')}.

ACONTECIMENTOS (linhas "E<id> | <data> | <título> | <resumo>"):
- "title": até 8 palavras, com o nome próprio do que foi e de quem é ("Prova de Ana no concurso dos Correios", "Aniversário de Bruno"), sem ponto final.
- "summary": uma frase em terceira pessoa, terminada em ponto; vazio se estava vazio.

Devolva todos os itens, cada um com o seu id (só o número).`
