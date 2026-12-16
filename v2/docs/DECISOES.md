# Decisões da v2

Guia para a implementação real do app. O mock em `v2/src` ainda não reflete estas decisões.

Registradas em 16 dez. 2026.

## 1. Entrada do WhatsApp em modo misto

- O export manual continua existindo: traz o histórico antigo e é o caminho seguro. Cada conversa só precisa ser exportada uma vez.
- O Recall no PC conecta como "dispositivo conectado" (protocolo do WhatsApp Web, via biblioteca não oficial como Baileys ou whatsmeow) e passa a receber as mensagens novas automaticamente, com mídia.
- A parte conectada é opcional e o usuário liga sabendo do risco: viola os termos do WhatsApp e pode gerar banimento. O export funciona sozinho para quem não quiser.
- Descartado por ora: app relay no Android lendo o `.db` (só alcança o backup criptografado, exige chave de 64 dígitos, só Android) e leitor de notificações.

## 2. Junção das duas fontes

- O export não tem identificador de mensagem e tem precisão de minuto. O conectado tem identificador e horário exato. Casar por conversa + autor + minuto + texto; na dúvida, manter as duas.
- O export identifica conversa e pessoas por nome; o conectado, por número. Na primeira sincronização o usuário confirma qual conversa exportada corresponde a qual conversa conectada, e o vínculo fica guardado.
- Esperar sobreposição no começo (o WhatsApp envia um pedaço do histórico recente ao conectar) e possíveis lacunas (PC desligado por dias, sessão derrubada se o celular ficar muito tempo sem abrir o app). Um novo export tapa buracos.

## 3. Mídia

- Importar com mídia nos dois caminhos: export "incluir mídia" (zip com arquivos; limite de mensagens menor, a confirmar) e mídia recebida pelo dispositivo conectado.
- Áudios transcritos, imagens descritas e indexadas, tudo pela fila de processamento.

## 4. Fotos fora do WhatsApp

- Sincronização automática com o Google Fotos não é possível: a API é restrita desde 2025 e o app só vê o que o usuário escolhe num seletor.
- Caminhos viáveis: Google Takeout (data, local, álbum) e pasta local de fotos (data e GPS do arquivo).

## 5. Correlação na Linha do tempo

- Cruzar fotos e conversas por data e hora, depois local, depois conteúdo. Fotos enviadas no próprio WhatsApp já ligam as duas coisas.
- Reconhecimento de rostos para ligar fotos às pessoas do grafo fica para uma segunda etapa.

## 6. Motor de IA no início do desenvolvimento

- Usar a API do Gemini para facilitar: LLM para síntese e extração, e embeddings multimodais para texto e mídia no mesmo índice.
- Isso muda o padrão "local por padrão" durante o desenvolvimento: mensagens e mídia saem do computador.
- Manter o motor atrás de uma interface para trocar por modelo local depois.
- Continua valendo a regra de que a busca funciona sem chamada de LLM.

## A confirmar

- Limite de mensagens do export com mídia.

## Impacto no que já foi decidido

Estas decisões substituem duas premissas anteriores da proposta da v2:

- "Export manual com merge incremental" era a única entrada; agora é uma de duas.
- "Local por padrão, com modelo de nuvem opcional por chave própria" passa a valer só como destino. No desenvolvimento, o padrão é Gemini.

O que não muda: mensagens como fonte de verdade imutável com identidade estável, índices reconstruíveis apontando para ids de mensagem, fila de trabalhos persistente e idempotente, pessoas por participante com junções confirmadas pelo usuário, e a bancada de avaliação antes de mexer na busca.
