# Sincronização pelo WhatsApp

O arquivo exportado continua sendo o jeito de trazer o histórico antigo. A conexão mantém em dia, daqui para a frente, as conversas que a pessoa escolher.

## Como funciona

- Fica em Ajustes › WhatsApp (`#/ajustes/whatsapp`), com um atalho em Importar.
- Antes de conectar, a tela mostra o aviso de risco e só libera o botão depois que a pessoa marca "Entendi os riscos". A data do aceite fica em `settings` (`sync.consentAt`).
- A conexão usa a [Baileys](https://github.com/WhiskeySockets/Baileys) (`baileys` 7.2.3, MIT), um cliente de WhatsApp Web que não é oficial. O Recall aparece no celular em Dispositivos conectados.
- Pareamento por código QR. A sessão fica em `<dados do app>/whatsapp/session.db`, nunca no repositório. Desconectar tira o computador da conta e apaga esse arquivo; as mensagens já trazidas ficam.
- Só leitura: nenhuma mensagem é enviada, nada é marcado como lido, a presença fica desligada (`markOnlineOnConnect: false`) e toda função do socket, menos as poucas de leitura que o Recall usa (`READ_CALLS` em `src/core/sync/session.ts`), é trocada por uma que dá erro. O que a própria Baileys manda pelo protocolo continua: o recibo de entrega marcado como inativo (quem mandou vê entregue, como já vê pelo celular, nunca lido), as chaves de criptografia e o aviso de indisponível.
- Nenhuma conversa é guardada sem ser escolhida. As mensagens recentes que o celular manda das outras ficam só na memória enquanto o app está aberto, para entrar na hora se a conversa for escolhida.
- Sincroniza ao abrir o app e a cada 6 horas enquanto ele estiver aberto; "Sincronizar agora" faz o mesmo na hora. Com a conexão aberta, as mensagens novas entram assim que chegam. Cada passada fica em `sync_runs` (quando, quantas novas, quantas já estavam importadas, erro).
- As mensagens novas entram na tabela `messages` como as importadas e passam pela mesma fila (`enqueueForChat`): busca, sentido, fatos e resumos.
- Fotos de perfil das conversas escolhidas e de quem escreve nelas são salvas em `<dados do app>/whatsapp/fotos` (verificadas no máximo uma vez por semana) e chegam ao renderer como `recall-photo://foto/<arquivo>` nos campos `photo` de `UiChat`, `UiParticipant` e `UiPerson`.

## Como junta com o que já foi importado

Ao escolher uma conversa, o Recall decide uma vez em qual conversa importada ela entra (`src/core/sync/match.ts`):

1. Mensagens: as recentes que o celular mandou já estão numa conversa (mesmo minuto, mesmo texto).
2. Telefone: uma conversa individual exportada só com o número do contato (os celulares brasileiros batem com e sem o 9 a mais).
3. Nome: o nome salvo do contato, ou o nome do grupo.

Se duas conversas empatam, ela vira uma conversa nova: juntar errado mistura duas pessoas. O motivo aparece ao lado da conversa na lista.

Cada mensagem nova é comparada com as do mesmo minuto e da mesma pessoa na conversa: texto igual (ignorando a marca "editada" do export) ou, para mídia e apagadas, o mesmo tipo. Se já existe, só é ligada, não entra de novo. O que entra recebe a mesma identidade que a importação daria, então importar o arquivo depois não repete as mensagens de texto.

### Juntar à mão

Quando a mesma conversa ficou em dois lugares (um empate virou conversa nova, ou o mesmo grupo foi importado com nomes diferentes), dá para juntar as duas à mão (`src/core/chats/merge.ts`):

- Em Conversas, abra uma delas e use "Juntar com outra conversa" no painel ao lado. Em Ajustes › WhatsApp, a conversa que empatou mostra "Juntar à mão".
- A janela lista as conversas do mesmo tipo, com as que têm mais gente em comum no topo, e diz antes quantas mensagens entram e quantas já estavam lá. Nada muda até confirmar.
- Quem escreve é casado por "Você", pelo mesmo nome, pela mesma pessoa já ligada, e, em conversa individual, pela única outra pessoa. As mensagens repetidas usam a mesma comparação da sincronização (mesmo minuto, mesma pessoa, texto igual ou mesmo tipo de mídia) e ficam uma vez só, com a mídia e as ligações da sincronização passadas para a que fica.
- Fatos, momentos, resumos e busca da conversa que some são apagados e a conversa que fica volta para a fila (`enqueueForChat`). A sincronização passa a apontar para ela, com o motivo "como você escolheu" (`manual`).
- Recusa juntar uma conversa com ela mesma, grupo com individual, duas conversas que o WhatsApp sincroniza ou enquanto a fila trabalha nelas.
- Não dá para desfazer.

## O risco

O WhatsApp não permite clientes não oficiais e pode restringir ou banir o número que usa um. O dono do projeto aceitou o risco com a condição de que a pessoa seja avisada na tela de conexão, antes de conectar. Se o WhatsApp recusar a conexão, a tela diz isso e sugere olhar o celular antes de tentar de novo.

## Limites

- Edições e reações não entram; a mensagem fica como chegou. Mensagens de sistema (entrou, saiu, mudou o nome) também não.
- Áudios, fotos e vídeos são baixados depois de cada passada, enquanto o WhatsApp ainda os serve; mídia antiga fica só como marcação. Importar depois um export com mídia não repete essas mensagens, só traz os arquivos que faltavam (`docs/midia.md`).
- O horário vem do fuso deste computador; o export usa o do celular. Em fusos diferentes, a comparação com o importado falha e a mensagem pode aparecer duas vezes.
- Conversa escolhida depois do pareamento recebe só o que ainda estiver na memória e o que chegar dali em diante. Para o histórico, importe o arquivo.
- Se a conta conectada mudar de número, as escolhas e os contatos da conta anterior são esquecidos.
- Até um pareamento de verdade, só foi verificado o que não precisa de conta: a lógica de junção e de mapeamento (testes com dados inventados), a conexão chegando ao código QR e as telas (`RECALL_SYNC_PREVIEW=<estado>` troca a conexão por uma falsa para fotografar: `aviso`, `qr`, `conectando`, `conectado`, `erro`, `saiu`).
