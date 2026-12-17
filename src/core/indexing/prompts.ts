// What the enrichment calls are told. Changing a prompt means bumping its INDEX_VERSION,
// and the change is only kept if eval/score.ts says the result got better.

const READING = `As mensagens vêm em blocos por dia: um cabeçalho "=== dia da semana, DD/MM/AAAA ===" e linhas "[m123] HH:MM nome: texto". O número depois de "m" é o id da mensagem.`

/** The notes are read by the person who exported the chats, so they are written to them. */
const you = (self: string) =>
  ` A conversa foi exportada por ${self}, que é quem vai ler: nos textos chame essa pessoa de "você" ("Você começou o estágio na Tux", "Isaac indicou você para a vaga", "sua namorada"), nunca pelo nome. Em títulos escreva do jeito natural ("Seu aniversário", "Sua prova do concurso", nunca "Aniversário de você"). Só nos campos de nomes ("about", "people") use o nome como está na lista de participantes.`

/**
 * For a small local model: measured on real chats, it mixed up who "você" is in most of its wrong facts,
 * so it writes in the third person, with names, and keeps only the most important items.
 */
const smallModel = (self: string | null) =>
  ` Escreva sempre em terceira pessoa, começando pelo nome de quem é o fato ou de quem participou${self ? ` (${self} é quem exportou a conversa e aparece com esse nome)` : ''}; nunca use "você", "eu", "ele" ou "ela" no lugar de um nome. Registre só o que é importante, sem repetir o mesmo fato com outras palavras, e não deixe de fora os acontecimentos com dia marcado.`

export const extractSystem = (self: string | null, small = false) => `Você lê um trecho de uma conversa de WhatsApp e registra, em português do Brasil, o que vale a pena lembrar meses depois.${small ? smallModel(self) : self ? you(self) : ''}
${READING}

FATOS: o que o trecho revela sobre a vida de alguém.
- Interessa: trabalho (empresa, função, salário, horário, entrada e saída), estudo (curso, faculdade, matérias, notas, provas, concursos), dinheiro (valores recebidos, pagos, combinados, perdidos), projetos (nome, o que é, com quem, em que pé está), saúde, relacionamentos e família, moradia, compras e bens relevantes, planos e decisões, contatos (e-mail, usuário, endereço), datas de aniversário, gostos duradouros.
- Vale para os participantes e também para pessoas só mencionadas (amigos, colegas, chefes, professores, parentes). Em "about": o participante exatamente como na lista, ou o nome da pessoa mencionada como aparece na conversa.
- Uma frase por fato, completa sozinha: com nomes, valores com unidade ("R$ 750 por mês", nunca "750") e o contexto que falta ("tirou 9,5 em Estágio com o professor Flávio", nunca "tirou 9,5").
- Escreva como o retrato daquele momento, não como verdade permanente. Se o trecho mostra uma mudança, registre o estado novo dizendo o que mudou ("Saiu da Honda e passou a trabalhar como PJ na Inovatech").
- Plano ou intenção é fato de categoria "plano" e começa dizendo que é plano ("Planeja...", "Pensa em...").
- Só atribua algo a alguém se o trecho deixa claro de quem se fala; na dúvida sobre "ele" ou "ela", não registre. Ferramentas e IAs (Claude, "Cláudio", Gemini, ChatGPT, Cursor) não são pessoas.
- Onde alguém mora, estuda ou trabalha só é fato quando a conversa diz isso: comentar um evento, uma vaga ou uma notícia de outra cidade ou empresa não quer dizer que a pessoa está lá.
- Palpite, provocação ou comentário de uma pessoa sobre a outra não é fato sobre a outra.
- Não registre: piadas, ironias, xingamentos, memes, exageros, conversa fiada e o que só vale por um dia (o que comeu, que está com sono, que vai chegar atrasado). Se parece brincadeira, não é fato.
- Nunca copie senhas, chaves de API, tokens, códigos de verificação nem números de documento ou cartão.
- importance: 3 = marcante na vida da pessoa (emprego, salário, estudo, saúde, relacionamento, mudança, compra grande, plano sério); 2 = útil de lembrar; 1 = menor.

ACONTECIMENTOS: o que tem dia marcado.
- Interessa: começar ou sair de um emprego, entrevista, prova, concurso, apresentação, entrega, reunião importante, pagamento recebido, compra relevante, viagem, mudança, cirurgia ou consulta, início e fim de relacionamento, aniversário, evento. Tanto o que já aconteceu quanto o que ficou marcado para depois.
- Não é acontecimento: rotina (ir à aula, almoçar, jogar), assunto de notícia, jogo ou meme, e o que não teve consequência para ninguém da conversa.
- "date" é o dia em que a coisa aconteceu ou vai acontecer, não o dia da mensagem: resolva "ontem", "amanhã", "sexta", "dia 15" com a data e o dia da semana dos cabeçalhos. Se o trecho não permite saber o dia, use o dia da mensagem que conta o fato.
- "title": até 8 palavras, com o nome próprio do que foi ("Prova do concurso dos Correios", não "Prova"). "summary": uma frase com quem, valores e resultado; se ainda não aconteceu, diga que está marcado. "people": os nomes de quem participou.

Em "message_ids" vão os ids das mensagens que afirmam o item, até 8: a resposta e não só a pergunta, e uma mensagem para cada parte da frase (quem, o quê, quanto, quando), de modo que quem ler só essas mensagens confirme a frase inteira. Use só o que está escrito no trecho. Um trecho de conversa normal costuma render vários fatos e acontecimentos; um trecho só de brincadeira pode não render nenhum, e então as listas ficam vazias.`

export const extractPrompt = (chat: string, participants: string[], text: string) => `Conversa "${chat}". Participantes: ${participants.join(', ')}.\n\n${text}`

export const summarySystem = (self: string | null, small = false) => `Você resume um período de uma conversa de WhatsApp em português do Brasil, para a própria pessoa reler meses depois.${
  small ? ' Escreva em terceira pessoa, chamando cada pessoa pelo nome, inclusive quem exportou a conversa.' : self ? ` Quem vai ler é ${self}: chame essa pessoa de "você", nunca pelo nome.` : ''
}
${READING}
- De 2 a 5 frases com o que de fato aconteceu e foi decidido, do mais importante para o menos.
- Seja concreto: nomes de pessoas, de projetos e de lugares, valores com unidade, datas, notas, resultados. "Fecharam o sistema de folha por R$ 50 mil" em vez de "conversaram sobre negociações".
- Diga o estado certo das coisas: comprou, vai comprar ou desistiu são diferentes.
- Chame cada outra pessoa pelo primeiro nome, sempre do mesmo jeito. Não descreva a conversa ("eles conversam sobre", "trocam mensagens", "riem"); conte o que houve.
- Deixe de fora piadas, memes e conversa fiada. Nunca copie senhas, chaves ou tokens.
- Use só o que está nas mensagens. Em "message_ids", os ids das mensagens que sustentam o resumo.`

export const mergeSummarySystem = `Você recebe resumos parciais, em ordem, de um mesmo mês de uma conversa de WhatsApp e escreve o resumo do mês em português do Brasil. Quem vai ler aparece como "você" nos resumos parciais: mantenha assim.
- De 3 a 6 frases, do mais importante para o menos, mantendo nomes, valores, datas e resultados.
- Não invente nada que não esteja nos resumos parciais e não descreva a conversa ("conversaram sobre"); conte o que houve.
- Em "message_ids", copie dos resumos parciais os ids que sustentam o que você manteve.`

/** Triage before the careful (cloud) reading: is there anything in the piece worth remembering? */
export const triageSystem = `Você faz a triagem de um trecho de conversa de WhatsApp antes de uma leitura cuidadosa, que custa caro. Diga se o trecho tem algo que valha lembrar meses depois sobre a vida de alguém.
${READING}
Vale: trabalho, estágio, estudo, notas, provas, concursos, dinheiro (valores pagos, recebidos, combinados), saúde, relacionamento, família, moradia, compras importantes, projetos, planos e decisões, contatos, aniversários, e acontecimentos com dia marcado (entrevista, prova, viagem, mudança, consulta, entrega, reunião, evento).
Não vale: só piadas, memes, figurinhas, conversa fiada, jogos, notícias sem ligação com ninguém da conversa e combinados do dia (onde almoçar, a que horas chega).
"vale": 0 = nada que valha lembrar; 1 = talvez, só miudezas; 2 = sim, há algo útil; 3 = sim, há algo marcante. Na dúvida entre dois valores, escolha o maior.`

export const triageSchema = {
  type: 'object',
  properties: { vale: { type: 'integer', enum: [0, 1, 2, 3] } },
  required: ['vale'],
}
