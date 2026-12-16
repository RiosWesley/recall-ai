# Recall (app)

App desktop (Electron) que transforma exports do WhatsApp numa memória local e pesquisável.

## Rodar

```sh
npm install
npm run dev          # janela do app (renderer na porta 5174)
npm run typecheck
npm test             # parser, merge, fila, fusão, filtros, custos
npm run eval         # recall@k da busca sobre eval/data (motor falso sem chave)
npm run eval:generate  # regenera eval/data a partir das fixtures de v2/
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

Chave do Gemini: variável `GEMINI_API_KEY` ou Ajustes › Motor de IA (guardada com `safeStorage`).
Sem chave, a busca por palavras funciona e as tarefas de IA ficam esperando.

`RECALL_USER_DATA=<pasta>` troca a pasta de dados; `RECALL_SMOKE_DIR=<pasta com exports>` roda o smoke
(importa, busca, percorre as telas e sai).

## Onde está cada coisa

- `src/core`: importação, banco e migrações, fila de tarefas, indexação, busca e perguntas (sem Electron)
- `src/main`: processo principal, IPC, chave do motor
- `src/shared`: contrato tipado do IPC
- `src/renderer`: as telas (cópia de `v2/src`, ligada ao IPC)
- `eval`: gerador de dados, perguntas e medição
