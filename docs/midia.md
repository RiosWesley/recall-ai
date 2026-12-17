# Mídia: áudios, fotos e vídeos

O Recall lê a mídia das conversas e guarda o que leu junto da mensagem original: a transcrição de um áudio, a descrição de uma foto (com o texto que aparece nela) ou de um vídeo (o que acontece, o que é dito e o texto na tela). Esse texto entra na busca por palavras, na busca por significado, nos fatos, nos resumos e nas respostas, e as citações continuam apontando para a mensagem de mídia.

## De onde vem o arquivo

- **Export "com mídia"**: o zip traz os arquivos ao lado do `.txt`. Cada arquivo é ligado à mensagem pela marca do export (`IMG-...jpg (arquivo anexado)` no Android, `<anexado: ...>` no iPhone). Código: `src/core/media/fromExport.ts`.
- **Sincronização**: cada mensagem de áudio, foto ou vídeo que chega pela Baileys entra numa fila (`sync_media`). Depois de cada passada, o Recall baixa o que o WhatsApp ainda serve, até 200 arquivos por vez e 3 tentativas por arquivo. Não pede ao celular para reenviar mídia antiga (esse pedido manda uma mensagem pela conta). Figurinhas e GIFs ficam de fora. Código: `src/core/sync/mediaDownload.ts`.

Os arquivos ficam em `<pasta de dados>/midia/<2 letras>/<sha256>.<ext>`, um por conteúdo: o mesmo arquivo mandado duas vezes ocupa espaço uma vez. Nada é copiado para o repositório. Limite por arquivo: foto 20 MB, áudio 40 MB, vídeo 100 MB. Acima disso a mensagem fica marcada como "grande" e o arquivo não é guardado.

Importar um export com mídia depois de uma importação sem mídia, ou depois da sincronização, não repete as mensagens: a mensagem de mídia é reconhecida pelo minuto, pela pessoa e pelo tipo, e só recebe o arquivo.

## Como é lido

Uma tarefa nova na fila, "Áudios, fotos e vídeos" (`media`), lê os arquivos que ainda não têm leitura e, ao terminar, refaz a busca, os fatos e os resumos da conversa. Uma leitura que falhou é tentada de novo até 3 vezes; "Reprocessar" a conversa devolve as tentativas. Falta de chave, de cota ou de rede pausa a tarefa, como nas outras. No modo local sem o ffmpeg, áudios e vídeos ficam esperando sem contar tentativa, as fotos da conversa são lidas mesmo assim, e a tarefa volta sozinha quando o ffmpeg é instalado. Na nuvem, os arquivos enviados junto com o pedido somam no máximo 48 MB na memória ao mesmo tempo.

O texto é guardado com o tipo (transcrição ou descrição) e o modelo que o fez, e chega aos modelos marcado como `[Áudio, transcrição automática]`, `[Imagem, descrição automática]` ou `[Vídeo, descrição automática]`, com `[Legenda]` para o que a pessoa escreveu. Quando um trecho tem mídia lida, o prompt avisa que essas linhas não foram digitadas e podem ter erros.

| Modo | Quem lê | Como |
|---|---|---|
| Nuvem | Gemini 3.5 Flash-Lite | áudio, foto e vídeo inteiros (vídeo com som); acima de 14 MB o arquivo sobe pela Files API e é apagado depois |
| Misto | Gemini 3.5 Flash-Lite no Flex | o mesmo, pela metade do preço |
| Local | Gemma 4 E4B com o projetor de áudio e imagem (llama.cpp) | áudio cortado em pedaços de até 30 s nas pausas; vídeo lido como 6 quadros mais a transcrição do som |

O modo local precisa de dois downloads além do Gemma 4 E4B: o projetor `mmproj-gemma-4-E4B-it-Q8_0.gguf` (560 MB, modelo `gemma-4-e4b-media` em `src/core/ai/local/catalog.ts`) e o ffmpeg 9.1 (119 MB, `installFfmpeg`; um ffmpeg no PATH também serve).

## Medição

`eval/media` tem 10 arquivos inventados (348 KB): áudios gerados com a voz do Windows (um de 67 s e um com ruído), fotos de um recibo (uma torta e borrada), um cartaz e um desenho, e um vídeo curto com fala e texto na tela. `cases.json` lista os fatos que cada leitura precisa manter. `make.ps1` refaz os arquivos.

```
node eval/media.ts --mode nuvem            # ou --mode local, --tier flex, --only PTT, --show
```

| Modo | Fatos mantidos | Tempo (10 arquivos) | Custo |
|---|---|---|---|
| Nuvem | 64 de 64 | 11,8 s | US$ 0,005 |
| Local (5,6 GB de VRAM no pico) | 63 de 64 | 16,6 s, com 4 s para carregar o modelo | zero |

O local perdeu "aluguel" no áudio com ruído. Um minuto de áudio custa cerca de US$ 0,001 na nuvem (metade no Flex), uma foto cerca de US$ 0,0005.

## Limites

- Os áudios de teste são falas limpas de voz sintética. Áudios reais, com sotaque, barulho e gente falando junto, não foram medidos e devem sair piores, principalmente no local.
- O áudio no llama.cpp ainda é marcado como experimental. Antes de cortar nas pausas, um corte no meio de uma palavra trocou "950" por "250", e um áudio longo lido de uma vez inverteu um "passou" para "não passou".
- O vídeo no modo local não vê movimento: são 6 quadros e o som. Áudios locais param em 30 min e o som de vídeos em 10 min.
- A mídia da sincronização foi testada só com mensagens simuladas; o download de verdade pela Baileys não foi verificado com uma conta. Mídia antiga que o WhatsApp já não serve fica sem arquivo.
- Mudar um prompt de `src/core/ai/mediaPrompts.ts` pede subir `INDEX_VERSION.media`, o que relê toda a mídia.
