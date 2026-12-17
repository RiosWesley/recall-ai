# Recall

App desktop (Electron) que transforma exports do WhatsApp numa memória local e pesquisável.

## Rodar

```sh
npm install
npm run dev          # janela do app (renderer na porta 5174)
npm run typecheck
npm run dist         # instalador do Windows em dist/ (docs/instalador.md)
npm test             # parser, merge, fila, fusão, filtros, custos
npm run eval         # recall@k da busca sobre eval/data (motor falso sem chave)
npm run eval:generate  # regenera eval/data a partir de eval/fixtures
npm run eval:real -- --data <pasta de dados>   # recall@k nas conversas reais (abaixo)
```

### Medir a busca nas conversas reais

Em Buscar (num resultado) e em Perguntar (numa fonte), "É a resposta certa" guarda um caso:
a pergunta e a mensagem certa, pela identidade estável que a importação usa (sobrevive a
reimportar a conversa). Os casos aparecem em Ajustes › Motor de IA › Respostas marcadas.

`eval/real.ts` mede Recall@1/5/10 e MRR por modo (palavras, embeddings, fusão) contra esses casos:

```sh
npm run eval:real -- --data <pasta> --no-engine              # só palavras, de graça
npm run eval:real -- --data <pasta> --save eval/.data/real-baseline.json
npm run eval:real -- --data <pasta> --compare eval/.data/real-baseline.json   # quais casos melhoraram ou pioraram
npm run eval:real -- --data <pasta> --json                   # a mesma coisa em JSON
```

- Pasta: `--data` ou `RECALL_USER_DATA`. Embeddings só com `GEMINI_API_KEY` no ambiente (a chave guardada no app não é legível fora dele).
- Saída: só números, ids de caso e posições; nunca texto de mensagem, nomes ou a pergunta.
- `recall.db` é aberto só para leitura. As únicas escritas: o cache dos vetores das perguntas
  (`recall-eval-cache.db`, ao lado) e uma linha em `engine_usage` por chamada, tipo `avaliacao`.
- Custo: zero chamadas de geração (o motor do eval recusa). A única chamada é embedding das
  perguntas, em lote e em cache por hash do texto; repetir custa zero. O fim da saída diz quantas
  chamadas houve e quanto custaram.
- Datas na pergunta ("ano passado") são lidas a partir do dia em que o caso foi marcado; nenhum filtro é aplicado.

Chaves: Gemini (`GEMINI_API_KEY`) e OpenRouter (`OPENROUTER_API_KEY`), pela variável ou em Ajustes › Motor de IA (guardadas com `safeStorage`, nunca mandadas para a tela nem para o log).
Sem chave, a busca por palavras funciona e as tarefas de IA ficam esperando; o modo local não precisa de chave.

### Motor de IA: econômico, nuvem, misto ou local

Ajustes › Motor de IA › "Onde o Recall trabalha" escolhe o modo (pede confirmação; vale na hora):

- **Econômico** (padrão para quem começa): fatos, resumos, perfis e respostas no DeepSeek V4.1 Flash pelo OpenRouter, só em provedores que não guardam os dados; busca por significado neste computador (EmbeddingGemma, como no misto); mídia lida aqui se o leitor de mídia estiver instalado, senão no Gemini Flex se houver chave do Gemini, senão espera. Precisa da chave do OpenRouter e do motor local (cerca de 1,1 GB). Cerca de 6 vezes mais barato que a nuvem: `docs/motor-openrouter.md`.
- **Nuvem**: tudo no Gemini. Melhor qualidade e mais rápido; é o que custa. Pastas de dados de antes do modo econômico (com conversas ou chave do Gemini e sem modo salvo) ficam na nuvem.
- **Misto**: fatos, resumos e perfis no Gemini Flex (metade do preço, mais lento), respostas no Gemini, busca por significado neste computador. Precisa da chave e do motor local (servidor e EmbeddingGemma, cerca de 1,1 GB de download).
- **Local**: tudo neste computador, sem chave e sem custo; lê pior e acerta bem menos respostas (45% contra 85% nas medições).

A mesma tela baixa o motor local e os modelos (com progresso, cancelar, espaço livre e a placa de vídeo encontrada), remove modelos e mostra qual modelo faz cada trabalho e onde. Trocar de modo refaz a busca por significado de todas as conversas com o modelo do novo modo; o que estava sendo processado volta para a fila e continua no motor novo. Processamento diz onde a tarefa em andamento roda. Medidas, escolhas e limites: `docs/motor-local.md`.

**Estimativa de custo e tempo.** Importar (ao escolher os arquivos) e Processamento (por conversa com trabalho pendente e no total) mostram uma faixa de custo e de tempo para o modo em uso, com os outros modos a um clique. As taxas medidas e a fonte de cada uma ficam em `src/shared/estimate.ts`; com pelo menos 2.000 mensagens já processadas num modo, a conta passa a usar o custo e o tempo registrados neste computador. É estimativa: a tela diz isso, e as medidas vêm de uma rodada em 3 conversas reais.

`RECALL_USER_DATA=<pasta>` troca a pasta de dados; `RECALL_SMOKE_DIR=<pasta com exports>` roda o smoke
(importa, busca, percorre as telas e sai). `RECALL_SYNC_PREVIEW=<estado>` troca a conexão com o WhatsApp por uma falsa, só para fotografar as telas (`docs/sincronizacao.md`).

### Primeiro uso e Dados

- **Primeiro uso** (`src/renderer/src/screens/Onboarding`): aparece quando não há conversas nem motor configurado, depois de apagar tudo, ou por Ajustes › Sobre › "Ver a apresentação do começo". Até cinco passos (o que é, como a IA roda, chave, downloads, primeira conversa), sempre com "Pular"; o passo fica guardado no banco e retoma se o app fechar. A recomendação (`recommend.ts`) põe o modo sugerido em `src/shared/engineModes.ts` primeiro se os downloads cabem no disco, senão a nuvem; o local só é marcado como bom com placa NVIDIA de 8 GB ou mais.
- **Ajustes › Dados**: tamanho de cada parte da pasta de dados e do motor local (à parte), "Apagar só o que a IA gerou" (fatos, acontecimentos, resumos, perfis, vetores e leituras de mídia; as mensagens ficam e tudo volta para a fila) e "Apagar tudo e começar do zero", que pede a palavra APAGAR e pergunta se mantém chaves e modo, aparência e modelos baixados (o padrão é manter). O app desconecta o WhatsApp, para fila, downloads e servidores locais, grava o pedido e reinicia; a abertura seguinte apaga banco, mídia e sessão antes de abrir qualquer arquivo e cria um banco novo só com o que foi mantido (`src/core/wipe`, com testes). Só apaga nomes conhecidos dentro da pasta de dados e, se pedido, `engine`, `models` e `tools` da pasta do motor local; uma pasta que seja raiz do disco ou contenha a pasta do usuário é recusada. Apagar uma conversa só não existe.

## O que o app tira das conversas

As mensagens importadas nunca mudam. Tudo o que vem delas é refeito por tarefas na fila, com versão (`src/core/indexing/versions.ts`):

1. `index` e `embed`: busca por palavras e por significado nas mensagens.
2. `extract`: a conversa é lida em janelas presas ao calendário (mês, senão dias, senão partes do dia; `windows.ts`), todas as mensagens passam por uma janela. De cada janela saem fatos (sobre quem, categoria, importância, quando foi dito) e acontecimentos (com o dia em que ocorreram, não o da mensagem), sempre com as mensagens de origem. Vale para quem está na conversa e para quem só é citado.
3. `summarize`: um resumo por mês.
4. `profile` (uma tarefa para todas as conversas): lê os fatos de cada pessoa em ordem de tempo e marca os que um fato mais novo substituiu e os que só repetem outro; escreve um texto curto sobre quem é a pessoa hoje; sugere o nome de um contato salvo só pelo número. Fatos nunca são apagados: os substituídos aparecem em "Antes".
5. Perguntar usa as anotações (fatos e acontecimentos mais próximos da pergunta, com data) junto com trechos das mensagens, e só mostra frases que citam mensagens.

Fatos, acontecimentos e bios seguem o padrão de `docs/fatos-e-bios.md` (terceira pessoa, com o nome, inclusive o de quem exportou): a extração usa o prompt medido e cada parte lida passa por uma padronização curta. Prompts em `src/core/indexing/prompts.ts`, `src/core/indexing/standardPrompts.ts` e `src/core/people/profile.ts`. Mudou um prompt: suba a versão e meça.

Modelos (`src/core/ai/models.ts`): extração e perfis no `gemini-3.8-flash`, resumos no `gemini-3.5-flash-lite`. Medido em 3 conversas reais (17,7 mil mensagens): a extração no flash-lite achava cerca de metade do que o 3.8-flash acha.

### Medir a extração e as respostas em conversas reais

```sh
export GEMINI_API_KEY=...
node eval/lab.ts build --data <pasta nova> --exports <pasta com .zip/.txt> --self "<seu nome no export>"
node eval/lab.ts dump  --data <pasta> --out <pasta>          # mensagens e o que foi tirado delas, em texto, para conferir
node eval/lab.ts ask   --data <pasta> --questions perguntas.json --out respostas.json
node eval/score.ts --data <pasta> --golden <pasta com golden-*.json> --answers respostas.json [--only answers] [--verbose 1]
npm run build && node eval/shots.mjs --data <pasta> --out <pasta> inicio pessoas pessoas/p1   # fotos das telas
```

- O gabarito (`golden-*.json`: fatos, acontecimentos e perguntas com resposta, cada um com as mensagens que o provam) é escrito por quem leu a conversa. `score.ts` usa um modelo como juiz para dizer quanto do gabarito o app registrou, se uma amostra do que ele registrou se sustenta nas mensagens citadas, e se as respostas batem.
- Conversas, gabarito e saídas são privados: ficam fora do repositório.
- `build` gasta de verdade (cerca de US$ 1,30 para 17,7 mil mensagens) e imprime o gasto no fim.

## Onde está cada coisa

- `src/core`: importação, banco e migrações, fila de tarefas, indexação, busca e perguntas (sem Electron); `src/core/sync`, a conexão com o WhatsApp
- `src/main`: processo principal, IPC, chave do motor
- `src/shared`: contrato tipado do IPC
- `src/renderer`: as telas, ligadas ao IPC
- `electron-builder.yml`, `build` e `scripts/icon.ts`: o instalador e o ícone
- `eval`: gerador de dados, perguntas e medição; `lab.ts`, `score.ts` e `shots.mjs` para conversas reais

## Estado

A v1 foi dada como completa em 16 de dezembro de 2026: importar, buscar, perguntar, pessoas, conversas, linha do tempo, processamento e ajustes funcionam e passaram pela revisão visual.

A v2 está completa, faltando conferir no mundo real o que não dá para testar aqui:

- **Parear uma conta de verdade do WhatsApp.** A sincronização só foi vista com a conexão falsa (`RECALL_SYNC_PREVIEW`) e com mensagens simuladas; falta parear, sincronizar, ver as fotos de perfil e baixar áudios, fotos e vídeos de uma conta real, e ver o caso de um contato que aparece pelo número e pelo id de privacidade.
- **Rodar o instalador.** O pacote foi conferido pelo `dist/win-unpacked` numa pasta de dados vazia; o instalador e o desinstalador em si (atalhos, a pergunta sobre os dados, instalar por cima) e o aviso do SmartScreen ainda não foram vistos numa máquina.
- **Áudios de verdade no modo local.** A leitura local só foi medida com áudios de voz sintética, limpos (`docs/midia.md`).
- **Nuvem e misto depois das últimas mudanças.** A verificação final (dados inventados, pasta nova, app empacotado) rodou só no modo local, sem nenhuma chamada ao Gemini. Ficaram sem rodar de ponta a ponta na nuvem e no misto: a padronização dos fatos logo depois da extração, o limite de memória da mídia enviada ao Gemini e a troca de modo com os vetores refeitos. A escolha do padrão vem de medidas anteriores nas conversas reais (`docs/fatos-e-bios.md`), não de uma medida nova.

Já feito na v2:

- **Motor misto, local e nuvem.** Os três modos funcionam no app e se trocam em Ajustes › Motor de IA (acima, "Motor de IA: nuvem, misto ou local"); o motor local é baixado e removido pela mesma tela. Os modelos foram escolhidos medindo com `eval/score.ts` contra a linha de base do Gemini (`docs/motor-local.md`).
- **Indexar mídia.** Áudios são transcritos e fotos e vídeos descritos (com o texto que aparece), pelo Gemini nos modos nuvem e misto e pelo Gemma 4 E4B com projetor no local. Os arquivos vêm do export com mídia ou da sincronização, ficam na pasta de dados um por conteúdo, e o texto lido entra na busca, nos fatos, nos resumos e nas respostas, marcado como automático. A conversa mostra a foto, o player e a leitura. Como funciona, medidas e limites: `docs/midia.md`.
- **Fatos e bios uniformes.** Fatos, acontecimentos e bios seguem um padrão escrito (terceira pessoa com o nome, uma frase por fato, datas e valores num formato só, bio em ordem fixa), pedido pelos prompts dos dois motores e garantido em parte por código, que também junta o mesmo fato anotado duas vezes sem perder as mensagens de origem. Dados antigos passam por um prompt de padronização, sem ler a conversa de novo. Padrão, medidas e limites: `docs/fatos-e-bios.md`.
- **Confirmar quem é a pessoa citada.** Um nome citado que pode ser mais de uma pessoa, que bate só em parte, ou que foi ligado sozinho por ser exatamente o nome de alguém vira uma pergunta em Pessoas › "Quem é quem" e na ficha da pessoa ("Pode ser Pedro"), com dois trechos da conversa como prova. Só pergunta quando há fatos importantes ou momentos em jogo, das mais relevantes para as menos, e nunca trava a importação. A resposta (é esta pessoa, é outra, não sei) vale por conversa, fica guardada (`mention_links`), sobrevive a reprocessar e a importar de novo, e pode ser desfeita; fatos, momentos e bios seguem a resposta. Na ficha dá para ligar à mão um nome citado à pessoa e desligar os que não são dela. Código em `src/core/people/mentions.ts`.
- **Fotos nos orbes.** A foto de perfil aparece dentro dos orbes de pessoa e de conversa (lista de conversas, Início, Pessoas, ficha, leitor, resposta), com a cor da pessoa na borda; sem foto ou se ela não carrega, fica o orbe de sempre. Só foi visto com fotos geradas para teste (`RECALL_PREVIEW_PHOTOS=1` em desenvolvimento cria contatos com fotos na pasta de dados aberta), ainda não com uma conta pareada.
- **Juntar duas conversas à mão.** Quando a mesma conversa ficou em dois lugares, Conversas › conversa › "Juntar com outra conversa" (ou "Juntar à mão" em Ajustes › WhatsApp) mostra quantas mensagens entram e quantas já estavam lá, e só junta depois de confirmar; as repetidas ficam uma vez só e a conversa volta para a fila. Não dá para desfazer (`docs/sincronizacao.md`).
- **Aparência em Ajustes.** Tema claro, escuro ou o do Windows (o escuro é feito nos tokens de cor, então vale em todas as telas), movimento reduzido numa chave só que vale para o CSS e para o código das animações, e fotos nos orbes, que só aparece quando alguma pessoa ou conversa tem foto. A escolha fica guardada no banco. Tamanho do texto e densidade não entraram: os tamanhos ainda estão escritos tela a tela, e uma opção que mudasse só parte do app seria pior que nenhuma.
- **Busca do topo com digitação direta.** O campo fica na barra do título; começar a digitar em qualquer tela (fora de um campo) ou Ctrl K leva para ele. Os resultados por palavras aparecem na hora e os pelo sentido logo depois; setas escolhem, Enter abre o escolhido ou tudo em Buscar, Ctrl Enter manda o texto para Perguntar e Esc fecha. Substitui a paleta.
- **Instalador.** `npm run dist` gera `dist/Recall-Setup-<versão>.exe` (electron-builder, NSIS): instala por usuário sem pedir administrador, com atalhos no menu Iniciar e na área de trabalho, e o desinstalador pergunta se apaga os dados (o padrão é manter). Os dados continuam em `%APPDATA%\recall`, a mesma pasta do desenvolvimento; uma instância por pasta de dados; a janela volta do tamanho e no lugar em que foi fechada. Sem assinatura digital (o SmartScreen avisa) e sem atualização automática. Como gerar, o que vai dentro e como lançar: `docs/instalador.md`.
- **Sincronizar pelo WhatsApp.** Falta parear uma conta de verdade. Ajustes › WhatsApp conecta a conta pela Baileys (não oficial), depois de um aviso de risco com aceite explícito; a pessoa escolhe quais conversas manter em dia, e elas se juntam às conversas importadas sem repetir mensagens. Sincroniza ao abrir e a cada 6 horas, só lendo. As fotos de perfil ficam salvas e aparecem nos orbes. Como funciona, o risco e os limites: `docs/sincronizacao.md`. Código em `src/core/sync`.

Ordem em que a v2 foi feita: motor misto, sincronização pelo WhatsApp, mídia, pessoa citada, fatos e bios uniformes, acabamento (Aparência, busca do topo) e por fim o instalador.
