# Motor OpenRouter (DeepSeek V4.1 Flash) contra o Gemini

O motor OpenRouter (`src/core/ai/openrouter/`) implementa o `AiEngine` sobre a API compatível com OpenAI do OpenRouter. Por padrão usa `deepseek/deepseek-v4.1-flash-1214` para fatos, acontecimentos, resumos, perfis e respostas. Os embeddings continuam no computador (EmbeddingGemma 300M, pelo motor local) e a leitura de mídia é a do motor que fornece os embeddings. No app é o modo **Econômico** (`economico` em `src/core/ai/mode.ts`), o padrão para pastas de dados novas; no banco de testes, `eval/lab.ts --engine openrouter`.

Tudo aqui foi medido em 17 de dezembro de 2026 com `eval/lab.ts` e `eval/score.ts`: 3 conversas reais (17.675 mensagens), o mesmo gabarito, as mesmas 72 perguntas, o mesmo código e os mesmos prompts nos dois lados. Os relatórios ficam em `eval/.data/real/scores/score-or-*.txt` (fora do git). Só números agregados.

## Como o motor funciona

- **Saída estruturada:** `response_format` `json_schema` com `strict: true`; o esquema do app vai com todos os objetos fechados (`additionalProperties: false`) e os campos opcionais continuam opcionais. Funcionou em todos os provedores que serviram as chamadas: nenhuma resposta veio fora do formato.
- **Roteamento privado:** toda chamada leva `provider: { data_collection: "deny", require_parameters: true }`. Só servem provedores que não guardam nem treinam com os prompts e que aceitam o esquema. Com essa regra o provedor oficial da DeepSeek fica de fora (ele guarda os dados), assim como Tenstorrent (sem saída estruturada).
- **Ordem de provedores:** opção `order` do motor, com padrão `DEFAULT_ORDER` (`modelrun/fp4`, `together/spot`, `deepinfra/fp8`) e `allow_fallbacks: true`: se os três estiverem fora, qualquer outro que cumpra as regras atende. `order: []` deixa o OpenRouter escolher pelo preço.
- **Custo real:** o custo de cada chamada vem na resposta do OpenRouter (`usage.cost`) e é o que vai para a tabela de gastos (`UsageEntry.costUsd`). O preço de tabela em `prices.ts` é só reserva para uma resposta sem custo.
- **Novas tentativas:** 429 e 5xx esperam e tentam de novo (2 s, 8 s, 20 s); 401/403 viram `auth`, 402 (sem crédito) e 429 viram `quota`. Uma resposta cortada ou que não é JSON é pedida de novo até 2 vezes. Uma resposta que estourou o limite pensando é pedida de novo **sem raciocínio** (medido: com raciocínio ligado, algumas chamadas de perfil pensavam 16 mil tokens e nunca respondiam). Uma resposta cujos `message_ids` não são as mensagens do trecho também é pedida de novo (veja "Provedores").
- **Cabeçalhos:** só `X-Title: eval`, genérico. Nenhum `HTTP-Referer` e nada que identifique o dono.

## No app

- **Modo:** Ajustes › Motor de IA › "Onde o Recall trabalha" › Econômico. Texto (fatos, resumos, perfis, respostas) no OpenRouter com raciocínio `low`, a ordem de provedores padrão e as regras privadas acima; busca por significado com o EmbeddingGemma pelo motor local. Mídia: o leitor local quando instalado; senão o Gemini Flex, se houver chave do Gemini (só a mídia vai ao Google); senão a tarefa de mídia espera o leitor, como no modo local.
- **Precisa de:** chave do OpenRouter e o motor local com o EmbeddingGemma (cerca de 1,1 GB). Sem a chave, as tarefas de IA esperam com "Esperando a chave do OpenRouter".
- **Chave:** guardada como a do Gemini (`safeStorage` do Electron no banco, ou a variável `OPENROUTER_API_KEY`); nunca vai para a tela nem para o log. O IPC é por provedor (`engine:setKey(provedor, chave)`, `engine:clearKey`, `engine:test`). O teste de conexão usa `GET /api/v1/key`, que não gasta nada.
- **Gastos:** cada chamada grava o custo que o OpenRouter informa; Ajustes mostra o total do OpenRouter (cobrado) separado do Gemini (estimado pelo preço de tabela).
- **Verificado de ponta a ponta** no app empacotado (`out/`), numa pasta de dados nova com uma conversa inventada de 12 mensagens: extração, resumo, perfis e uma resposta no OpenRouter, busca no motor local; 11 chamadas, US$ 0,0017 no total.
- **"Do not overthink":** toda chamada ao OpenRouter (estruturada e respostas) leva no fim do prompt de sistema "Do not overthink. Reason only as much as the task needs, then answer." (`DO_NOT_OVERTHINK`). **Não foi medido aqui**: veio de um teste de fora em que isso sozinho cortou os tokens de raciocínio para um terço com acerto quase igual. Os números deste documento são de antes dessa instrução. Os prompts do Gemini e do local não mudaram. Nenhuma versão de índice subiu: nenhum dado do app foi feito por este motor antes do modo existir, e subir a versão refaria a extração de todo mundo, inclusive de quem usa o Gemini.

## Configuração escolhida

- **Raciocínio `low`** para fatos, resumos, perfis e respostas. Na conversa menor, sem raciocínio a cobertura dos fatos de importância 3 foi 20% (juiz DeepSeek) e com `low` foi 60%; as respostas certas foram de 71% para 100% (8 perguntas). Custa mais: o raciocínio foi 91% dos tokens de saída do build.
- **Prompts da nuvem**, os mesmos do Gemini. A variante para modelo pequeno (`--small-prompts`) não ganhou dos prompts da nuvem com raciocínio e mudaria a comparação.
- **Provedor:** a segunda rodada completa usou a ordem padrão (atendida 100% pelo ModelRun).

## Comparação (mesmo juiz dos dois lados)

Três builds completos e novos com o código atual: Gemini (modo `nuvem`, gemini-3.8-flash, embeddings `gemini-embedding-2`); DeepSeek rodada 1 (OpenRouter escolhendo o provedor pelo preço, sem a checagem de ids); DeepSeek rodada 2 (ordem padrão de provedores e checagem de ids). Cada build foi julgado pelos dois juízes. Formato: coberto / coberto ou parcial.

### Juiz Gemini (gemini-3.8-flash, o da linha de base)

| Medida | Gemini | DeepSeek 1 | DeepSeek 2 |
|---|---|---|---|
| Itens extraídos (fatos / acontecimentos) | 423 / 83 | 846 / 106 | 1.038 / 154 |
| Fatos, importância 3 | 54% / 91% | 62% / 89% | 68% / 99% |
| Fatos, importância 2 | 33% / 77% | 44% / 79% | 56% / 93% |
| Acontecimentos, importância 3 | 63% / 90% | 70% / 88% | 80% / 98% |
| Acontecimentos, importância 2 | 49% / 73% | 47% / 80% | 58% / 99% |
| Resumos mensais (itens imp. 3) | 22% / 68% | 45% / 81% | 42% / 81% |
| Data certa nos acontecimentos | 100% | 100% | 100% |
| Precisão dos fatos (ok / trivial) | 80% / 2% | 66% / 12% | 75% / 5% |
| Precisão dos acontecimentos (ok, amostra de 15 a 21) | 62% | 40% | 42% |
| Respostas corretas | 86% | 69% | 82% |
| fato / quando / mudança / resumo | 92 / 90 / 77 / 71 | 72 / 85 / 31 / 86 | 88 / 90 / 46 / 100 |
| Recusou quando devia (7 perguntas) | 43% | 14% | 29% |

A linha de base antiga (build Gemini de 16/12, mesmo juiz) deu fatos imp. 3 45% / 92%, acontecimentos imp. 3 63% / 95%, resumos 25% / 68%, precisão dos fatos 78%, respostas 85%, recusas 29%. O build Gemini novo ficou no mesmo lugar, então a comparação vale.

### Juiz DeepSeek (V4.1 Flash, raciocínio `low`)

| Medida | Gemini | DeepSeek 1 | DeepSeek 2 |
|---|---|---|---|
| Fatos, importância 3 | 41% / 94% | 51% / 89% | 61% / 99% |
| Fatos, importância 2 | 31% / 80% | 37% / 79% | 50% / 93% |
| Acontecimentos, importância 3 | 63% / 93% | 58% / 88% | 65% / 98% |
| Acontecimentos, importância 2 | 43% / 85% | 46% / 80% | 58% / 100% |
| Resumos mensais | 20% / 72% | 36% / 84% | 40% / 82% |
| Precisão dos fatos (ok) | 79% | 82% | 85% |
| Precisão dos acontecimentos (ok) | 76% | 47% | 68% |
| Respostas corretas | 71% | 63% | 69% |
| fato / quando / mudança / resumo | 88 / 90 / 38 / 14 | 72 / 80 / 23 / 57 | 72 / 90 / 38 / 57 |
| Recusou quando devia | 57% | 57% | 57% |

**Concordância entre os juízes** (mesmo build Gemini): cobertura parecida (fatos imp. 3 com parcial 91% contra 94%, acontecimentos 90% contra 93%, resumos 68% contra 72%) e precisão dos fatos quase igual (80% contra 79%). O juiz DeepSeek é mais duro nas respostas (71% contra 86%), sobretudo em "mudança" e "resumo", e conta menos "coberto" estrito nos fatos. A ordem entre os builds é a mesma nos dois juízes: a rodada 2 do DeepSeek cobre mais que o Gemini em tudo; o Gemini tem precisão melhor nos acontecimentos e responde melhor perguntas de "mudança".

**Leitura:** o DeepSeek extrai 2 a 2,5 vezes mais itens e cobre mais do gabarito (fatos, acontecimentos e resumos), com precisão dos fatos parecida e mais miudezas. Os acontecimentos dele são menos precisos (amostra pequena, mas os dois juízes concordam) e as respostas sobre "o que mudou" ficam atrás. A rodada 1 mostra o que acontece sem a checagem de ids: trechos inteiros perdidos em silêncio (veja abaixo).

## Custo

OpenRouter: custo informado por chamada (é o cobrado). Gemini: tokens registrados vezes o preço de tabela (US$ 0,75 / 3,75 por 1M; dobra em 2027), ou seja, **estimativa**. Os embeddings ficam separados para a geração ser comparável.

| Etapa | Gemini (estimado) | DeepSeek 1 (real) | DeepSeek 2 (real) |
|---|---|---|---|
| Extração (entrada / saída, tokens) | 637 mil / 366 mil: US$ 1,848 | 651 mil / 1,04 mi: US$ 0,435 | 660 mil / 1,10 mi: US$ 0,251 |
| Resumos | 448 mil / 17 mil: US$ 0,178 | 420 mil / 157 mil: US$ 0,104 | 396 mil / 131 mil: US$ 0,040 |
| Perfis | 51 mil / 138 mil: US$ 0,556 | 264 mil / 656 mil: US$ 0,287 | 319 mil / 665 mil: US$ 0,148 |
| **Build, só geração** | **US$ 2,58** | **US$ 0,83** | **US$ 0,44** |
| **Por 1.000 mensagens** | **US$ 0,146** | **US$ 0,047** | **US$ 0,025** |
| Embeddings | 467 mil: US$ 0,093 | local, US$ 0 | local, US$ 0 |
| Respostas (72 perguntas) | 688 mil / 10 mil: US$ 0,554 | 553 mil / 35 mil: US$ 0,060 | 552 mil / 31 mil: US$ 0,025 |
| **Por pergunta** | **US$ 0,0077** | **US$ 0,0008** | **US$ 0,0003** |
| Juiz (uma rodada completa) | US$ 0,65 a 0,83 (estimado) | US$ 0,16 a 0,20 | US$ 0,16 a 0,20 |

Com o preço do Gemini de 2027 o build dele passa a US$ 0,29 por 1.000 mensagens: 12 vezes o da rodada 2.

**Entrada e saída no DeepSeek:** o raciocínio foi 91% dos tokens de saída na rodada 1 e 90% na rodada 2. Com o ModelRun (US$ 0,035 / 0,22 por 1M), a saída é cerca de 94% da conta. Da entrada do build da rodada 2, 45% veio do cache do provedor (extração 50%, perfis 70%, resumos 14%, respostas 7%); na rodada 1 o cache só foi contado nas últimas chamadas.

**Gasto real no OpenRouter neste pacote:** uso da chave de US$ 0,00 antes para US$ 2,22 depois (inclui testes na conversa menor, sondagens de provedores, os dois builds completos, as perguntas e quatro rodadas do juiz DeepSeek). **Gemini neste pacote:** cerca de US$ 5,52 estimados (build 2,68, perguntas 0,55, três rodadas do juiz 2,29).

### O registro do Gemini deixa algo de fora?

O registro (`usage.ts`, chamado em `gemini.ts`) cobre extração, resumos, perfis, respostas, embeddings e mídia, e soma os tokens de raciocínio à saída. O que ele não vê:

- **O juiz** (`eval/score.ts`) não passa pelo registro. Cada rodada completa custa US$ 0,65 a 0,83. Agora o próprio score mostra a estimativa.
- **Chamadas em andamento quando o processo morre** (as rodadas de 10 minutos do banco de testes) são cobradas e não registradas: até 4 por corte no Gemini.
- **Tentativas que falham** (429, 5xx) normalmente não são cobradas e também não são registradas; não muda a conta.
- **O histórico de testes:** as pastas de dados do banco de testes desta máquina registram cerca de US$ 14 de Gemini em builds e perguntas no último dia, mais umas 15 rodadas do juiz fora do registro (US$ 10 a 12). Somado a este pacote, dá entre US$ 30 e 35 em dois dias só de medição. Isso, e não um erro de preço, é a explicação mais provável para a conta real ficar muito acima da estimativa de um build. Não foi possível comparar com a fatura do Google daqui.

## Provedores

Na rodada 1 (OpenRouter escolhendo pelo preço) 17 provedores atenderam. Os que mais serviram, com o custo efetivo para a nossa mistura (dólares por 1M de tokens de entrada mais saída): Relace 20% das chamadas (US$ 0,24), Morph 16% (0,23), Sail Research 13% (0,19), Inferact vLLM 11% (0,26), Together 7% (0,14), Pearl Research 6% (0,20), Doubleword 5% (0,21), ModelRun 5% (0,13), River, Parasail, CoreWeave, Ionstream (0,34 a 0,36) e outros abaixo de 3%. Na rodada 2, o ModelRun atendeu 100%.

**Ids errados:** sondando a mesma janela de extração em vários provedores, cerca de uma resposta em cinco voltou com todos os `message_ids` vazios ou com números pequenos inventados (visto em Pearl Research, DeepInfra, Together Spot e Inferact vLLM, nunca no ModelRun em 4 sondagens e 239 extrações). O app descarta item sem prova, então isso apagava trechos inteiros sem erro, e nos resumos aparecia como "Resumo sem mensagens de origem válidas" (3 tarefas na rodada 1, refeitas na rodada seguinte). Por isso o motor confere os ids contra o trecho e pede de novo. Na rodada 2 a checagem não precisou agir.

**Projeção com o provedor mais barato:** os tokens da rodada 1 ao preço de tabela do ModelRun dariam US$ 0,46 por build, ou US$ 0,026 por 1.000 mensagens, o que bate com os US$ 0,025 medidos na rodada 2. Together Spot (US$ 0,06 / 0,24) fica perto, mas é capacidade ociosa: pode ser interrompido e ter fila, por isso é a segunda opção com fallback. DeepInfra (US$ 0,098 / 0,294, fp8) é o terceiro. O ModelRun roda o modelo em fp4; nas medidas a qualidade não caiu, mas essa é a escolha mais barata, não a mais conservadora.

**Cache:** os prompts já começam pelo que não muda (o prompt de sistema) e terminam no texto da conversa e na pergunta, e os provedores fazem cache sozinhos. Como a saída é cerca de 94% da conta e quase toda a entrada é texto único da conversa, mexer nos prompts por cache economizaria no máximo uns 5%. Não foi feito.

## Velocidade

| | Gemini | DeepSeek 1 | DeepSeek 2 |
|---|---|---|---|
| Build completo (17.675 mensagens) | cerca de 19 min | cerca de 33 min | cerca de 65 min |
| Mensagens por minuto | cerca de 900 | cerca de 530 | cerca de 270 |
| Extração | dentro dos 19 min | 7 min | 14 min |
| Primeiro texto da resposta (mediana / p90) | 2,3 s / 2,8 s | 1,9 s / 4,5 s | 2,6 s / 6,5 s |

Por que o DeepSeek 2 levou mais de uma hora: um provedor só (ModelRun), cada extração pensando cerca de 30 s (mediana), e os perfis. Os perfis com raciocínio levaram 48 dos 65 minutos: chamadas de até 150 s, algumas pensando até estourar 16 mil tokens e depois refeitas sem raciocínio, e a tarefa de perfil recomeça a pessoa em andamento quando o processo é cortado (o banco de testes roda em rodadas de 10 minutos). Os últimos 2 dos 40 perfis só terminaram sem raciocínio (21 s). No app, sem os cortes, o tempo seria menor, mas os perfis com raciocínio continuam sendo o gargalo e cerca de um terço do custo. Desligar o raciocínio só nos perfis é a próxima coisa a medir.

## Confiabilidade do formato

| | DeepSeek 1 | DeepSeek 2 |
|---|---|---|
| Chamadas estruturadas | 403 | 444 |
| Cortadas pensando (pedidas de novo) | 17 (15 de perfil) | 18 (17 de perfil) |
| JSON inválido | 0 | 0 |
| Ids fora do trecho pedidos de novo | não havia checagem | 0 |
| Erros de chamada | 1 | 0 |
| Tarefas que falharam e foram refeitas | 3 resumos | 0 |

## Limites e o que não foi verificado

- Uma rodada de cada lado: não há variância medida dos builds. Repetindo o mesmo juiz sobre a mesma conversa pequena, os números variaram até 15 pontos em grupos de 7 a 13 itens; nos totais das 3 conversas o ruído é bem menor.
- As exportações não têm mídia: a leitura de áudio e foto não foi testada aqui.
- O ModelRun em fp4 foi o provedor de uma rodada completa só; a confiabilidade dele com o tempo e em outros horários não foi medida. Os preços dos provedores mudam.
- "Recusar quando a conversa não responde" é fraco nos dois motores (7 perguntas só).
- O efeito do "Do not overthink" no custo, no tempo e na qualidade não foi medido neste banco de testes.
- O teste do Gemma 4 31B gratuito como plano gratuito foi adiado.

## Como repetir

```sh
export OPENROUTER_API_KEY=...   # nunca no repositório
node eval/lab.ts build --data <pasta> --exports <pasta> --self "<nome>" --engine openrouter --reasoning low --answer-reasoning low --parallel 16
node eval/lab.ts ask --data <pasta> --questions <perguntas.json> --out <respostas.json> --engine openrouter --reasoning low --answer-reasoning low
node eval/score.ts --data <pasta> --golden <gabarito> --answers <respostas.json> --judge-engine openrouter   # sem a flag: juiz Gemini
node eval/openrouter-report.ts calls --data <pasta>   # provedores, tokens, cache, custo, tempo e falhas
node eval/openrouter-report.ts key                    # gasto total da chave
```

`--only-chat <id>` lê só uma conversa (os ids das mensagens continuam os de uma importação completa, que o gabarito cita); `--order a,b` muda a ordem de provedores (`--order none`: pelo preço); `--provider '<json>'` acrescenta regras de roteamento.
