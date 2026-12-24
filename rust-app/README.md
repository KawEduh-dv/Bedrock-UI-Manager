# Bedrock UI Manager — migração Rust

Reconstrução do backend da distribuição **0.7.14-beta.3**, usando a interface compilada recuperada do executável do proprietário. O código Electron existente na raiz não foi atualizado nem substituído.

**Estado: migração em validação, ainda sem equivalência integral.** Leia `PROGRESSO.md` antes de usar com projetos importantes. A interface continua em JavaScript/HTML/CSS; operações nativas são executadas em Rust. A aplicação nova não inicia Electron ou Node.

## Desenvolvimento no Windows

Na raiz do repositório:

Install the root dependencies with `pnpm install --frozen-lockfile`, then run:

```powershell
rtk proxy pnpm rust:prepare
rtk proxy pnpm rust:test
rtk proxy pnpm rust:build
rtk proxy pnpm rust:package -- --stage-only
```

The versioned `frontend-base/` snapshot and `frontend-base-manifest.json` replace the former requirement to recover an installed EXE. Preparation checks the complete file inventory, size and SHA-256 before applying the existing Rust frontend adaptations. Generated `frontend/` is ignored. The legacy Electron application at the repository root remains separate and unchanged; migration is still transitional and does not claim full parity.

On Windows, the wrappers reuse an existing `%LOCALAPPDATA%/CodexDev/rust` GNU environment, or use Cargo from PATH when that isolated environment is absent. `BUI_RUST_TOOL_ROOT` selects an already installed isolated toolchain; `CARGO_TARGET_DIR` selects the build cache. A fresh machine needs a supported Rust toolchain, Windows build tools, Node/pnpm and 7-Zip. The optional setup scripts are for an isolated GNU development environment; they are not required on a correctly configured system installation.

The executable is written to the selected Cargo target directory under `release/`. The frontend is embedded by Tauri without a Node server in production. Windows requires WebView2 and the accompanying loader DLL; no installer or code-signing certificate is configured. Distribution archives and SHA-256 checksums are created under `artifacts/rust-migration/delivery/<version>/`.

Packaging requires a clean Git checkout: the source archive is created from that commit, and the Windows package records the commit in `BUILD-INFO.json`. An extracted source ZIP can prepare and compile the application, but must be checked out from Git to create a release archive. Existing delivery directories are never overwritten.

## Importar menu aberto do Minecraft

No menu **Arquivo**, escolha **Importar menu aberto do Minecraft**. Para abertura direta de um formulário Action ou Modal, o addon de desenvolvimento precisa usar `traceBedrockForm(form, kind, script, { resourcePackId, version, file, root })` e o Minecraft precisa gravar o Content Log. Use o UUID e a versão do manifesto do Resource Pack, o caminho do JSON UI a partir da pasta do pack e o nome do controle raiz. A importação seleciona uma captura recente, com resposta pendente, e localiza a versão registrada do pack antes de aplicar os dados do formulário ao simulador.

Enquanto o importador estiver aberto, o Content Log é relido automaticamente a cada 1,5 segundo. Assim, uma captura publicada depois de abrir o painel também pode ser importada sem pressionar **Ler Content Log**.

Para HUD/Action Bar ou outra tela de um addon, copie `traceBedrockUiSnapshot` do painel de instrumentação e chame-o quando a tela aparecer. Atualize com `refresh()` quando os bindings do addon mudarem e finalize com `close()` quando a tela sumir. Passe o UUID/versão do RP, cada arquivo e controle raiz possíveis e um callback com os valores correntes. Se houver várias telas/arquivos registrados, o app pede uma escolha antes de abrir.

Quando o Content Log não tiver captura de runtime, expanda **Sem dados no Content Log? Analisar scripts do Behavior Pack** e selecione a pasta do Behavior Pack de desenvolvimento. O importador analisa JavaScript por AST sem executar o addon, lista formulários Action/Modal/Message e aplica ao preview `title`, `body`, textos dos botões, ícones e contagens que puder provar estaticamente. Valores que dependem do jogador ou do mundo ficam marcados como dinâmicos; use a ponte instrumentada para obter os valores exatos de runtime.

A busca por mundo inclui `hud_screen.json` (HUD/Action Bar) e localiza arquivos pela pilha registrada e pela biblioteca vanilla. Isso identifica candidatos, não prova qual menu está visível nem captura bindings internos do Minecraft. O Content Log também não expõe a prioridade efetiva dos packs por conta própria.

`scripts/verify-rust.cjs` executa formatação, testes do núcleo, testes de fontes e Clippy. O teste real de UI com fontes precisa de uma instalação legível do jogo ou de `BUI_FONT_SOURCE` apontando para uma pasta de fontes autorizadas. A comparação reproduzível usa `scripts/benchmark-rust-migration.cjs` depois desse teste, com três fontes idênticas nas duas versões.

## Dados e compatibilidade

Os dados da nova versão ficam em `%APPDATA%/bedrock-ui-manager-rust`. A variável `BUI_RUST_DATA` permite escolher outro perfil. O perfil Electron original não é modificado. Preferências de navegador e bibliotecas antigas não são transferidas automaticamente. As fontes são adquiridas da instalação do jogo; veja `FONTES.md`.

Arquivos `.json`, `.jsonc` e `.lang` permanecem nos seus formatos. Salvamento existente preserva UTF-8, BOM UTF-8 e UTF-16 com BOM; texto com codificação inválida é aberto somente para leitura. O salvamento compara o texto esperado com o disco, cria `.bak` e troca o arquivo por um temporário sincronizado no mesmo diretório. Conflitos são devolvidos à interface sem sobrescrever a versão externa.

ZIP, MCPACK e MCADDON são extraídos para cópias de trabalho no perfil Rust. Há limites de tamanho e contagem, rejeição de caminhos externos, entradas repetidas e links. Os testes usam pastas temporárias; nunca projetos pessoais.

## Estrutura

- `src/storage.rs`: codificação, identidade dos arquivos, autorização, leitura, escrita atômica, pastas e recentes.
- `src/packs.rs`: criação, importação e exportação de packs.
- `src/service.rs`: contratos do renderer, sessões, edição e recuperação.
- `src/extended.rs`: fontes, paletas, bibliotecas vanilla e editor externo.
- `src/fonts.rs`: aquisição automática das fontes instaladas, cache e seleção de variantes.
- `src/main.rs`: janela, IPC e encerramento.
- `bridge.js`: adaptação da API recuperada para comandos Rust, inclusive bytes de rascunhos de textura.
- `frontend-base/`: versioned frontend snapshot from the owner-provided 0.7.14-beta.3 distribution, with a SHA-256 input manifest.
- `frontend/`: generated Tauri resources; not edited or committed.

As operações de disco e os diálogos rodam fora da thread da interface. O serviço serializa comandos para preservar a ordem das gravações. A biblioteca vanilla usa trabalhos independentes, com progresso de download, extração e indexação e cancelamento cooperativo.

Na versão 0.7.15-beta.1, o `.bak` adjacente guarda um histórico comprimido de até 32 versões salvas. Backups antigos de texto são importados automaticamente. O Ctrl+Z recupera esse histórico ao reabrir o arquivo; o arquivo principal só muda ao salvar. O limite de histórico comprimido é 16 MiB, mantendo pelo menos uma revisão; a restauração inicial carrega até 8 MiB de texto, também mantendo uma revisão.

Em Configurações → Manutenção, “Restaurar aplicativo e reiniciar” pede a palavra REINICIAR e bloqueia a operação quando há alterações não salvas. Remove o cache vanilla e reinicia com outro perfil do navegador. JSONs, `.bak` e cópias de packs importados permanecem nos caminhos originais; configurações, fontes, biblioteca pessoal e rascunhos ficam em `reset-backups` no perfil.

No modo ingame, controles de entrada com `draggable` horizontal, vertical ou both e mapeamento pressionado `button.menu_select` podem ser arrastados sem gravar coordenadas no JSON. A contenção respeita o painel pai. Isso é simulação do editor e precisa ser conferido no Minecraft para cada tela.

## Portabilidade

O núcleo não depende de Electron nem de APIs exclusivas de Windows. Tauri oferece caminhos para desktop e mobile, mas **somente Windows está sendo validado neste trabalho**. Linux, macOS, Android e iOS ainda exigem adaptação de diálogos, abertura externa, armazenamento e layout, além de builds e testes reais.
