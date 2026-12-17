# Motor local e motor misto

O Recall pode trabalhar de três jeitos, escolhidos em Ajustes › Motor de IA e guardados na configuração `engine.mode` (tabela `settings`):

| Modo | O que roda onde |
|---|---|
| `nuvem` (padrão) | Tudo no Gemini, como na v1. |
| `misto` | Fatos, acontecimentos, resumos e perfis no Gemini pelo nível **Flex** (metade do preço, responde em minutos); respostas do Perguntar no Gemini normal; embeddings no computador. |
| `local` | Tudo no computador: Gemma 4 E4B para ler as conversas e responder, EmbeddingGemma 300M para a busca por significado. Nada sai da máquina. |

A escolha de cada peça foi feita medindo com `eval/score.ts` contra a linha de base do Gemini (3 conversas reais, 17,7 mil mensagens, mesmo gabarito e mesmo juiz). Os relatórios ficam em `eval/.data/real/scores/` (fora do git).

## O que foi escolhido e por quê

- **Servidor local: llama.cpp (`llama-server`), build `b13404`, CUDA 12.4.** Fala a API do OpenAI, aplica o esquema JSON durante a geração (o JSON sempre fecha) e atende vários pedidos juntos (`--parallel`). Na RTX 3070, CUDA foi 5 vezes mais rápido que Vulkan no mesmo modelo (4.470 contra 855 mensagens por minuto na extração). O pacote Vulkan (31 MB) continua no catálogo para máquinas sem NVIDIA.
- **Modelo local: Gemma 4 E4B (Q4_K_M, 5,0 GB).** Foi o único que chegou perto do Gemini nos fatos. Usa o modo "pensando" para fatos, acontecimentos, resumos e perfis (sem ele a cobertura dos fatos de importância 3 caiu de 39% para 19% numa conversa) e responde no Perguntar sem pensar (pensar não melhorou as respostas e as deixou mais lentas). As duas variantes são o mesmo arquivo e o mesmo servidor; o pensar é ligado por pedido.
- **Embeddings locais: EmbeddingGemma 300M (Q8_0, 0,33 GB, 768 dimensões).** Achou as mensagens certas tanto quanto o `gemini-embedding-2`: o contexto do Perguntar teve alguma prova da resposta em 98% das perguntas (Gemini: 95%) e, em média, 78% das provas (Gemini: 79%). Por isso o misto também usa embeddings locais: custo zero e busca por significado sem internet.
- **Misto: geração na nuvem, com Flex.** Nenhum modelo que cabe em 6 GB de VRAM igualou o Gemini em nada que se gera: fatos, acontecimentos, resumos e respostas pioraram de forma clara (tabela abaixo). Então o misto deixa a geração no Gemini e corta o custo pelo nível Flex, que cobra a metade, com a mesma qualidade (medido: igual à linha de base dentro do ruído do juiz). Flex é síncrono e serve bem para tarefas de fundo, mas cada chamada espera alguns minutos; o motor mantém 24 chamadas em andamento para compensar. As respostas do Perguntar ficam no nível normal, porque alguém está esperando.
- **Batch API do Gemini:** dá o mesmo desconto de 50%, mas exige criar um lote, esperar e buscar o resultado (até 24 h). O Flex dá o mesmo preço numa chamada comum, encaixa na fila de tarefas sem nada novo e por isso foi o escolhido.
- **Triagem local antes da nuvem (testada e descartada):** o modelo local marcava se uma janela tinha algo a lembrar, para a nuvem ler só as que têm. Nestas conversas, no limiar que não perde fatos importantes, ela pularia só 2% a 4% do texto. Pode valer para um grupo de memes; não há medida que justifique hoje.
- **Ajustes para modelo pequeno** (só quando o modelo é local; os prompts do Gemini não mudaram):
  - o texto é escrito em terceira pessoa com nomes, sem o "você": a maior parte dos fatos errados do modelo local era "você" posto na pessoa errada;
  - o esquema exige data de calendário (ano 19xx ou 20xx): sem isso o modelo escrevia anos impossíveis e os acontecimentos eram descartados;
  - as listas têm teto e as frases têm tamanho máximo, e `message_ids` vem antes do texto (primeiro a prova, depois a frase);
  - uma resposta que estoura o limite é tentada de novo, menos determinística;
  - no Perguntar, o modelo local recebe no fim do prompt um lembrete do formato das citações, e `[123]` é aceito como `[m123]`.

## Comparação (números agregados)

Recall contra o gabarito ("coberto / coberto ou parcial"), precisão numa amostra julgada contra as mensagens citadas, respostas do Perguntar corrigidas contra o gabarito.

| | Gemini (nuvem, linha de base) | Local (Gemma 4 E4B) |
|---|---|---|
| Fatos, importância 3 | 45% / 92% | 38% / 84% |
| Fatos, importância 2 | 35% / 75% | 32% / 79% |
| Acontecimentos, importância 3 | 63% / 95% | 45% / 73% |
| Acontecimentos, importância 2 | 38% / 72% | 35% / 77% |
| Resumos mensais (itens imp. 3) | 25% / 68% | 16% / 55% |
| Data certa nos acontecimentos | 100% | 93% |
| Precisão dos fatos (ok) | 78% (errado 3%) | 59% (errado 24%) |
| Precisão dos acontecimentos (ok) | 69% | 13% (amostra pequena, 16) |
| Respostas corretas | 85% | 45% |
| Contexto do Perguntar com alguma prova | 95% | 92% |

O misto usa os mesmos modelos do Gemini; numa conversa (gabarito de 89 fatos e 30 acontecimentos) o Flex deu fatos de importância 3 em 58% / 100% (linha de base na mesma conversa: 52% / 97%), precisão dos fatos 81% (70%), resumos 28% / 58% (23% / 67%): igual dentro do ruído.

Outras medidas que decidiram a escolha:

| Teste | Resultado |
|---|---|
| Respostas locais lendo as anotações do Gemini | 63% corretas (Gemini: 85%): resposta fica na nuvem no misto |
| Respostas locais pensando | 45% corretas, mais recusas e mais lentas |
| Qwen3.5 4B, sem ajustes, tudo local | fatos imp. 3 16% / 67%, precisão 18% |
| LFM2.5 1.2B (só uma conversa) | fatos imp. 3 0% / 13%; resumos sem citações válidas |
| LFM2.5 8B A1B (amostra de 16 janelas) | 3 de 16 respostas sem fim, ids inventados; descartado antes do juiz |
| Gemma 4 E4B sem pensar (uma conversa) | fatos imp. 3 19% / 77% (pensando: 39% / 94%) |

## Velocidade neste PC (RTX 3070 8 GB, Ryzen 5 5600)

| | Mensagens por minuto |
|---|---|
| Local, tudo (extração, resumos, perfis, embeddings) | cerca de 450 (17,6 mil mensagens em 39 min) |
| Local, só a extração | cerca de 770 |
| Local, embeddings | 17,6 mil mensagens em 15 s |
| Misto, extração no Flex (24 chamadas em andamento) | cerca de 530 |
| Nuvem (linha de base) | cerca de 1.800 |
| Resposta no Perguntar, local | cerca de 3 s por pergunta |

O Gemma com 4 vagas de 32 mil tokens ocupa cerca de 4,4 GB de VRAM; o EmbeddingGemma, mais uns 0,5 GB. Cabe ao lado dos 2 GB que o Windows já usa.

## Custo por 17,7 mil mensagens

Medido nos registros de gasto (`engine_usage`) da linha de base e da rodada do misto, preços de dezembro de 2026. O `gemini-3.8-flash` dobra de preço em 1º de janeiro de 2027; a segunda coluna já conta isso.

| Modo | Importar (até 31/12/2026) | Importar (a partir de 2027) | Cada pergunta |
|---|---|---|---|
| Nuvem | US$ 1,60 a 1,90 | US$ 3,10 a 3,60 | cerca de US$ 0,009 (0,017 em 2027) |
| Misto | US$ 0,75 a 0,90 | US$ 1,45 a 1,70 | igual à nuvem |
| Local | US$ 0 | US$ 0 | US$ 0 |

A faixa vem dos perfis, cujo custo variou entre as passadas medidas (US$ 0,35 a 0,62 no padrão). A extração é a maior parte: US$ 1,02 a 1,11 no padrão, US$ 0,51 no Flex.

## Trocar de modo no app

Ajustes › Motor de IA › "Onde o Recall trabalha" lista os três modos com qualidade, velocidade e custo medidos, e pede confirmação antes de trocar. A troca vale na hora:

- o que está sendo processado volta para a fila, termina a parte em andamento e continua no motor novo (as tarefas retomam de onde pararam);
- os servidores locais do modo anterior são desligados (liberam a placa de vídeo) e o motor novo abre o que precisa na primeira chamada;
- a busca por significado é refeita para o modelo de embeddings do novo modo (`ensureEmbeddings`), também ao abrir o app;
- tarefas que esperavam (sem chave, sem motor local) voltam a tentar.

O modo local funciona sem chave do Gemini. O misto precisa da chave e do motor local; enquanto faltar algo, o título da seção diz o quê, as tarefas de IA esperam com o motivo e a busca por palavras continua.

A mesma seção mostra a placa encontrada (`nvidia-smi`; sem NVIDIA o motor usa Vulkan), o espaço livre, cada peça com tamanho (servidor, Gemma 4 E4B, EmbeddingGemma), baixa uma de cada vez com progresso e cancelar (o que já veio fica e o próximo download continua dali), e remove modelos. Os gastos contam as chamadas locais com custo zero e as do Flex pela metade do preço. Processamento mostra se a tarefa em andamento roda neste computador ou no Gemini, e com qual modelo.

Código: `src/main/engineHolder.ts` (o motor do app, um `LocalHost` só, desligado ao fechar), `engineRoutes.ts` (o que cada modo roda onde e o que falta), `engineLocal.ts` (estado e downloads), `engineIpc.ts` (canais `engine:setMode`, `local:*`); a tela em `src/renderer/src/screens/Ajustes/ia/` (`mode/`, `local/`).

## Onde fica cada coisa

- `src/core/ai/local/`: catálogo (`catalog.ts`: release do llama.cpp e modelos, com tamanho e SHA-256), download com progresso e retomada (`download.ts`), extração do zip (`unzip.ts`), instalação e remoção (`install.ts`), o processo do servidor (`server.ts`: porta livre, espera carregar, reinicia depois de queda, morre com o app, mata servidores órfãos de uma execução anterior), um modelo de chat por vez na GPU (`host.ts`), a API HTTP (`client.ts`) e o `AiEngine` local (`engine.ts`).
- `src/core/ai/mixed.ts`: o motor que encaminha cada tipo de trabalho; `src/core/ai/mode.ts`: o modo salvo e a fábrica `createEngine(mode, deps)` com os padrões medidos.
- No disco: `%LOCALAPPDATA%\Recall\engine` (servidor, 1,4 GB) e `%LOCALAPPDATA%\Recall\models` (5,3 GB).
- Vetores: cada embedding guarda o modelo que o fez. A busca só compara vetores do modelo atual (antes, os vetores de fatos e acontecimentos não eram filtrados). `ensureEmbeddings(db, engine)` põe na fila o que falta para o modelo atual; voltar ao modelo anterior custa pouco: os vetores dos trechos ficam guardados e só os de fatos e acontecimentos são refeitos.
- Medir: `node eval/local.ts status|runtime <backend>|model <id>` instala; `node eval/lab.ts build|ask --mode nuvem|misto|local [--local-model <id>] [--local-answer <id>] [--route resumo=local,...] [--tier flex]`; `lab.ts ask --context-only` e `node eval/retrieval.ts` medem a busca sem gastar; `node eval/score.ts ... --error-kinds` conta os erros por tipo e `--only precision` julga só a precisão.

## Limites conhecidos

- O modo local é bem pior nas respostas (45% contra 85%), sobretudo em "como mudou" e "quando". É o preço de não mandar nada para fora.
- A precisão dos acontecimentos locais é baixa: o modelo marca como acontecimento muita coisa que não é. A amostra julgada foi pequena.
- Os perfis feitos pelo modelo local não têm medida própria (o `score.ts` não julga perfis).
- O Flex é "melhor esforço": em horas de pico o Google pode recusar (503) ou atrasar. O motor espera de 15 s a 5 min e tenta de novo; se ainda falhar, a tarefa falha e pode ser retomada de onde parou.
- Com o modelo local carregado, outro programa que use muita VRAM (um jogo) pode faltar memória. Só um modelo de chat fica carregado por vez.
- Medido em três conversas entre amigos. Um grupo grande, com muitos participantes, pode se comportar diferente.
