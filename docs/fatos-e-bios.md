# Fatos e bios: o padrão

Fatos e bios são lidos em listas, lado a lado, e vêm de modelos diferentes (Gemini na nuvem, Gemma no computador). Para que leiam como uma coisa só, todos seguem o mesmo padrão. Os prompts pedem o padrão; o código garante o que dá para garantir sem modelo (`src/core/indexing/standard/`); e `node eval/uniformity.ts --data <pasta>` mede quantos fatos e bios cumprem a parte que se confere por código.

## Fato

- **Voz:** terceira pessoa. A frase começa pelo nome de quem é o fato: "Ana começou o estágio na Tux." Quem exportou as conversas também é chamado pelo nome. Nunca "você", "eu", "ele" ou "ela" no lugar de um nome.
- **Nome:** o primeiro nome, com inicial maiúscula, sempre com a mesma grafia. O nome completo só quando duas pessoas da conversa têm o mesmo primeiro nome. Quem só é citado vai pelo nome com que aparece ("Carla", "a mãe de Bruno"). Contato salvo só pelo número fica com o número.
- **Tempo:** presente para o que vale naquele momento ("Ana trabalha na Tux como designer."), pretérito perfeito para o que aconteceu ("Ana saiu da Tux e passou a trabalhar como PJ."). Plano começa pelo verbo do plano logo depois do nome ("Ana planeja...", "Ana pensa em...", "Ana quer...") e é da categoria plano.
- **Tamanho:** uma frase, de 4 a 30 palavras e no máximo 200 caracteres, terminada em ponto. Duas informações independentes são dois fatos.
- **Datas:** dia conhecido em "12/03/2025"; só o mês em "março de 2025". Nunca "ontem", "amanhã", "hoje", "sexta", "semana que vem": o leitor lê meses depois.
- **Valores:** com unidade e espaço depois do símbolo: "R$ 750 por mês".
- **Categorias:** trabalho (emprego, função, salário, horário), estudo (curso, matérias, notas, provas, concursos), dinheiro (valores recebidos, pagos, devidos, fora do salário), projeto (algo que a pessoa constrói, com nome), saude, relacionamento (namoro, casamento, amizades marcantes), familia, moradia (onde mora, mudança), posse (bens relevantes), plano (intenção ainda não cumprida), contato (e-mail, usuário, endereço), gosto (gosto duradouro), outro.
- **Não se guarda:** piada, ironia, provocação, meme, exagero, conversa fiada, o que só vale por um dia (o que comeu, que está com sono, que vai se atrasar), palpite de uma pessoa sobre outra, e nunca senhas, chaves, códigos ou números de documento.
- **Repetição:** o mesmo fato da mesma pessoa dito em partes diferentes da conversa fica uma vez só, com o texto mais completo e as mensagens de todas as vezes em que foi dito.

## Bio

- **Voz e nome:** terceira pessoa, primeiro nome, como nos fatos. A primeira frase começa pelo nome; as seguintes começam pelo verbo ou pelo nome, nunca por "ele" ou "ela".
- **Ordem fixa,** de 2 a 3 frases e no máximo 70 palavras:
  1. quem a pessoa é para quem exportou as conversas, olhando a relação inteira (colega de faculdade, chefe, amiga de infância; de onde se conhecem, o que fazem juntos);
  2. o que faz hoje (trabalho, estudo, projeto principal);
  3. o que mais pesa agora, se houver (relacionamento, mudança, plano sério).
  Na bio de quem exportou as conversas a primeira frase é o que a pessoa faz hoje, e as outras seguem a mesma ordem.
- **Tempo:** presente para o que vale hoje; passado só para contar de onde vem a relação.
- **Fica de fora:** elogio, miudeza, comentário sobre o que falta nos registros. Só o que os fatos dizem.

## O que o código garante

Depois de cada geração, sem chamar modelo (e antes da passagem de padronização abaixo):

- espaços, aspas soltas, marcadores e travessões viram texto limpo; a frase começa com maiúscula e termina em ponto;
- "você" que sobrou vira o nome de quem exportou; "Ele"/"Ela" no começo de um fato vira o nome de quem é o fato;
- datas "2025-03-12", "12/3/25" viram "12/03/2025"; "R$750" vira "R$ 750";
- um fato que começa por "planeja", "pensa em", "pretende" ou "quer" depois do nome fica na categoria plano;
- fatos repetidos da mesma pessoa na mesma conversa (mesmo texto, ou quase as mesmas palavras com os mesmos números e sem uma negação de diferença) viram um só: fica o texto mais completo, a maior importância, a data mais antiga e as mensagens de todos.

O que pede leitura (repetições com palavras diferentes, fato que substitui outro) continua com o modelo, na passagem dos perfis.

## Dados que já existem

## Como o padrão chega aos fatos novos

A extração usa o prompt medido como linha de base (o mesmo de antes do padrão: na nuvem escreve para "você"; no local, em terceira pessoa). Cada parte lida passa em seguida pela passagem de padronização descrita abaixo, que reescreve os itens no padrão. Pedir o padrão inteiro já na extração foi medido e achou menos acontecimentos importantes (tabela no fim); extrair e depois padronizar ficou igual à linha de base. A passagem custa uma chamada curta por parte (só o texto das anotações).

## Dados que já existem

Mudar o padrão sobe a versão da extração. Na versão nova, cada parte da conversa cujas mensagens não mudaram não é lida de novo: os fatos e acontecimentos já guardados passam por um prompt de padronização (só o texto, sem as mensagens), que reescreve cada item sem acrescentar nem tirar informação. Uma reescrita que muda um número ou traz um nome que não estava no texto é recusada, e o item fica com o texto antigo, arrumado pelo código. Isso roda na fila de processamento como a extração (retoma de onde parou, gasto registrado em Motor de IA) e custa uma fração de extrair de novo. "Refazer análise", em Processamento, continua lendo a conversa inteira de novo. As bios são escritas de novo pela passagem dos perfis que vem depois.

## Medida

`node eval/uniformity.ts --data <pasta>` (de graça) conta a parte de fatos e bios que cumpre as regras conferíveis por código (forma, pessoa, nome, tamanho, uma frase, datas, categoria). Números da mudança para este padrão abaixo.

### Cobertura e precisão (3 conversas reais, 17,7 mil mensagens, juiz gemini-3.8-flash, nuvem)

Gabarito: 108 fatos e 40 acontecimentos de importância 3. "Coberto / +parcial" é a parte do gabarito que o app registrou; precisão é a parte de uma amostra do que o app registrou que as mensagens citadas sustentam.

| | fatos imp. 3 | acontecimentos imp. 3 | precisão fatos | precisão acontec. | respostas certas | recusa quando não há resposta |
|---|---|---|---|---|---|---|
| antes (prompt medido, "você") | 45% / 92% | 63% / 95% | 78% | 69% (16) | 85% | 29% (2 de 7) |
| padrão pedido na extração | 41% / 89% | 50% / 88% | 81% | 82% (17) | 85% | 43% (3 de 7) |
| prompt medido + padronização (o que ficou) | 47% / 92% | 65% / 95% | 84% | 56% (16) | não medido | não medido |

A última linha foi medida pela passagem que leva os dados antigos: as anotações da primeira linha reescritas no padrão. É o mesmo caminho que os fatos novos seguem agora (extrair com o prompt medido, depois padronizar), por isso vale para os dois. A precisão dos acontecimentos vem de amostras de 16 e 17 itens: um item muda 6 pontos, então as três linhas estão dentro do ruído. Numa conversa só (67 fatos e 25 acontecimentos de importância 3), pedir na extração só a terceira pessoa também perdeu acontecimentos (40% / 88% contra 72% / 96%), o que descartou essa variante.

Local (Gemma 4 E4B), precisão numa amostra de cerca de 70 fatos: 49% antes, 46% depois de padronizar, dentro do ruído. Cobertura e respostas do local depois do padrão não foram medidas de novo.

### Uniformidade (de graça, `eval/uniformity.ts`, dados inventados, modo local)

| | fatos no padrão | bios no padrão |
|---|---|---|
| anotações da v1 ("você", escritas pelo código da v1 com um motor de teste) | 0% de 118 (todas: "você" e sem o nome) | sem bios |
| as mesmas depois de abrir no app final (padronização pela fila, Gemma 4 E4B) | 88% de 49 (10% com "ontem"/"amanhã", que a padronização deixa como está; 2% com "você") | 100% de 2 |
| extração nova no modo local (4 conversas, 1.550 mensagens e 10 mídias) | 89% de 102 | 78% de 9 |

Os 118 fatos da v1 viraram 49 porque o motor de teste repetia o mesmo texto: as cópias foram juntadas e nenhuma das 87 mensagens citadas se perdeu. Na extração nova, o que ficou fora foi fato longo demais ou com duas frases (8%) e sobra da resposta do modelo local no texto (ids de fatos citados nas bios, "(importância 1)" num fato); essas sobras agora são tiradas pelo código e aparecem na conferência como "sobra".

As respostas não mudam de prompt com o padrão; a linha do meio (85%, as mesmas da linha de base) mostra que o texto das anotações em terceira pessoa não as piorou. Não houve medição nova nas conversas reais depois desta escolha: o trabalho final não tinha acesso às conversas nem podia chamar o Gemini. A nuvem e o misto com o caminho final (extrair e padronizar em seguida) não foram rodados.
