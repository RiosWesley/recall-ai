# Instalador para Windows

O Recall vira um instalador `.exe` com o electron-builder (NSIS). Não precisa de servidor, de conta de
desenvolvedor nem de certificado.

## Gerar

```sh
npm install
npm run dist
```

`npm run dist` compila o app (`electron-vite build`) e empacota (`electron-builder --win`). Sai em `dist/`,
que o git ignora:

- `dist/Recall-Setup-<versão>.exe`: o instalador (cerca de 127 MB na 0.1.0).
- `dist/win-unpacked/`: o app já instalado, sem instalador; `Recall.exe` roda direto dali (cerca de 400 MB).
- `*.blockmap` e `builder-debug.yml`: subprodutos do electron-builder, não são usados.

A versão vem de `package.json`. A configuração está em `electron-builder.yml`; o que só o instalador usa
fica em `build/` (ícone e `installer.nsh`).

O ícone é um orbe fjord desenhado pelos mesmos shaders dos orbes das telas
(`src/renderer/src/components/Orb/glass.ts`), com as cores de `tokens.css`. `npm run icon` gera de novo
`build/icon.ico` (16 a 256 px) e `build/icon.png` (512 px); `node scripts/icon.ts <semente>` muda o desenho
do tecido.

Empacotar não mexe em `node_modules`: o better-sqlite3 traz um binário Node-API pronto, o mesmo para o Node
dos testes e para o Electron, então nada é recompilado (`npmRebuild: false`). O Electron usado é o que já
está instalado (`electronDist`), sem baixar de novo. Na primeira vez o electron-builder baixa o NSIS e o
7-Zip para o cache dele (`%LOCALAPPDATA%\electron-builder\Cache`, poucos MB).

## O que vai dentro

- O app compilado (`out/`: processo principal, preload e telas) dentro de `resources/app.asar`.
- As dependências que rodam no processo principal: `@google/genai`, `baileys` e as dela, `better-sqlite3`.
  O binário do better-sqlite3 (`win32-x64.node`) fica fora do asar, em `app.asar.unpacked`, porque código
  nativo não carrega de dentro do asar. Não há extensão do SQLite: a busca por significado compara os
  vetores em JavaScript.
- Fora: `src/`, `eval/`, `docs/`, os binários do better-sqlite3 para outros sistemas, o código-fonte C++
  dele, e os pacotes que o vite já juntou nas telas (React, fontes) ou que só servem para compilar.
- Não vão no instalador: o motor local (llama.cpp), os modelos e o ffmpeg. São baixados em
  Ajustes › Motor de IA para `%LOCALAPPDATA%\Recall`, fora da pasta do app, como antes.

Fusíveis do Electron ligados no executável: não roda como Node (`ELECTRON_RUN_AS_NODE`), ignora
`NODE_OPTIONS` e `--inspect`, e só carrega o app de dentro do `app.asar`.

As telas do app gerado por `npm run build` têm uma Content-Security-Policy estrita (`electron.vite.config.ts`):
só scripts do próprio app, nenhuma conexão para fora da página, e fotos e mídia apenas pelos esquemas
`recall-photo://` e `recall-media://`. O `npm run dev` fica sem ela, porque o recarregamento ao vivo precisa
de script em linha. Conferido no `dist/win-unpacked`: todas as telas abrem sem erro no console e fotos,
áudios e vídeos carregam.

## Instalar e desinstalar

- Por usuário, sem pedir administrador: vai para `%LOCALAPPDATA%\Programs\Recall`. O instalador é de um
  clique (não pergunta pasta), cria atalho no menu Iniciar e na área de trabalho e abre o Recall no fim.
- Instalar uma versão nova por cima troca o app e mantém os dados.
- Desinstalar (Configurações › Aplicativos, ou "Desinstalar Recall" no menu Iniciar) pergunta se é para
  apagar também os dados. O padrão é Não. Sim apaga `%APPDATA%\recall` e `%LOCALAPPDATA%\Recall` (motor
  local e modelos). A desinstalação silenciosa (`/S`) e a que roda dentro de uma atualização nunca apagam.

## Onde ficam os dados

| O quê | Onde |
|---|---|
| Banco, mídia, fotos de perfil, conexão com o WhatsApp, chave do Gemini cifrada, posição da janela (`janela.json`) | `%APPDATA%\recall` |
| Motor local, modelos, ffmpeg | `%LOCALAPPDATA%\Recall` |
| O app | `%LOCALAPPDATA%\Programs\Recall` |

A pasta de dados é a mesma do `npm run dev`: o código fixa `%APPDATA%\recall` (`src/main/index.ts`), em vez
de deixar o Electron derivar do nome do produto. Assim instalar não deixa para trás os dados que já
existem. Como as duas formas usam a mesma pasta, só uma abre por vez: o Recall trava uma instância por
pasta de dados, e abrir de novo só traz a janela aberta para a frente.

Variáveis de ambiente no app instalado:

- `RECALL_USER_DATA=<pasta>` troca a pasta de dados (para testar sem tocar nos dados de verdade).
- `RECALL_SMOKE_DIR=<pasta com exports>` roda o smoke e sai, como no desenvolvimento.
- `GEMINI_API_KEY` continua valendo.
- `RECALL_SYNC_PREVIEW` e `RECALL_PREVIEW_PHOTOS` são ignoradas: só valem em desenvolvimento.

## Sem assinatura digital

O instalador e o app não são assinados (não há certificado). Consequências:

- Ao abrir o instalador baixado da internet, o Windows SmartScreen mostra "O Windows protegeu o
  computador". Para seguir: "Mais informações" › "Executar assim mesmo". O aviso some sozinho só quando o
  arquivo ganha reputação ou passa a ser assinado.
- Alguns antivírus olham com mais desconfiança um `.exe` sem assinatura.
- O aviso do SmartScreen e as propriedades do arquivo mostram o editor como desconhecido. Como a
  instalação é por usuário, o Windows não pede administrador, então não aparece o aviso do UAC.

Para assinar no futuro: um certificado de assinatura de código (ou o Azure Trusted Signing) e a seção
`win.signtoolOptions` (ou `win.azureSignOptions`) no `electron-builder.yml`.

## Lançar uma versão

Não há atualização automática: o Recall não procura versões novas. Para lançar:

1. Suba `version` em `package.json` (ex.: `0.2.0`).
2. `npm run dist`.
3. Teste o `dist/win-unpacked/Recall.exe` numa pasta de dados vazia (abaixo).
4. Publique o instalador, por exemplo como release no GitHub:
   `gh release create v0.2.0 dist/Recall-Setup-0.2.0.exe --title "Recall 0.2.0" --notes "..."`.
5. Quem já tem o Recall baixa e instala por cima; os dados ficam.

Atualização automática, se um dia fizer falta: `electron-updater` com o provedor GitHub (`publish` no
`electron-builder.yml`, que então também gera o `latest.yml`). Sem assinatura ela funciona, mas o aviso do
SmartScreen continua a cada versão.

## Conferir um pacote sem tocar nos seus dados

```powershell
$env:RECALL_USER_DATA = "C:\temp\recall-teste"      # pasta nova e vazia
$env:RECALL_SMOKE_DIR = "$PWD\eval\data"            # conversas sintéticas
.\dist\win-unpacked\Recall.exe
```

O smoke importa as conversas de `eval/data`, espera a busca por palavras, busca "receita do pão de queijo",
percorre as telas, imprime o resultado e fecha.

O que foi conferido na 0.1.0, com o `win-unpacked` numa pasta de dados nova: o banco foi criado e migrado,
as 8 conversas sintéticas (`.txt` e `.zip`) entraram, a busca achou as mensagens, as telas abriram sem erro,
a Baileys carregou, a sincronização falsa e as fotos de teste ficaram desligadas, o motor local foi achado
em `%LOCALAPPDATA%\Recall`, uma segunda abertura na mesma pasta só passou a vez e saiu, e fechar a janela
encerrou o processo (código 0) gravando `janela.json`.

Ainda não conferido: rodar o instalador e o desinstalador de verdade (atalhos, a pergunta sobre os dados,
instalar por cima) e parear uma conta do WhatsApp no app instalado.
