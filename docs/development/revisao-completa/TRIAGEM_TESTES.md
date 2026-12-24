# Triagem dos testes de interface

Esta triagem cobre os 130 testes que não passavam em `artifacts/ui-after-resources-fix`, a suíte rodada antes da etapa 1 da frente infra. Cada linha da tabela vem de execução real na worktree `fix/infra`, com uma aplicação Electron por vez.

## Resultado

| Execução | Aprovados | Reprovados | Tempo esgotado | Bloqueados |
| --- | ---: | ---: | ---: | ---: |
| Antes, sem base vanilla | 116 | 128 | 2 | 0 |
| Depois, com `STUDIO_OLD_ARTIFACTS` | 221 | 1 | 0 | 25 |

`STUDIO_OLD_ARTIFACTS` aponta para a parte de `artifacts/` extraída do RAR. Sem ela, os testes que dependem dessa evidência saem bloqueados, com o motivo.

## Como os testes foram classificados

| Categoria | Testes | O que significa |
| --- | ---: | --- |
| Base vanilla | 29 | Caíam só porque os samples não eram encontrados com Documentos redirecionado. Passam com BLD-02, sem mudança no teste. |
| Ambiente | 27 | Dependem de pack de terceiros, de arquivo de outra máquina, de rede ou do build empacotado. Saem bloqueados com o motivo, e a asserção segue a mesma. `native-clip-probe-reference-ui` e `vanilla-hotfix-ui` rodam quando `STUDIO_OLD_ARTIFACTS` aponta para a evidência do RAR. |
| Teste desatualizado | 65 | A interface mudou de propósito e o teste continuava no fluxo antigo. Foi atualizado sem afrouxar o que ele comprova. |
| Defeito real | 9 | O teste achou um problema do aplicativo. Foi corrigido, ou está listado em Pendências quando pertence a outra frente. |

## Tabela completa

| Teste | Antes | Categoria | Agora | Causa e o que foi feito |
| --- | --- | --- | --- | --- |
| `addon-compat-ui` | Reprovado | Ambiente | Bloqueado | Depende dos packs `pack.name` e `spire_of_echoes`. Caminhos e menus atualizados, sem execução aqui. Motivo registrado pelo teste: Pack de terceiros ausente: pack.name/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `addon-discovery-ui` | Reprovado | Ambiente | Bloqueado | Varre a pasta inteira de packs de terceiros. Motivo registrado pelo teste: Pack de terceiros ausente: pasta inteira. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `alignment-panel-ui` | Reprovado | Teste desatualizado | Aprovado | A saída do modo Animação agora é o botão Design: o botão Sair ficou só no menu. |
| `animation-autokey-ui` | Reprovado | Teste desatualizado | Aprovado | O campo Nome foi para Eventos e opções avançadas. |
| `animation-composite-drag-ui` | Reprovado | Teste desatualizado | Aprovado | R57 pôs Texturas por estado aberto antes das propriedades, de propósito. O teste fixava a ordem da R50. |
| `animation-guides-ui` | Reprovado | Teste desatualizado | Aprovado | Alinhamento abre o painel de posição. As guias ficam em Guias e encaixe. |
| `animation-scroll-selection-ui` | Reprovado | Teste desatualizado | Aprovado | O campo X só existe na aba Animação do Inspector, que o teste agora abre. |
| `animation-session-profile-ui` | Reprovado | Teste desatualizado | Aprovado | O documento passou a guardar mais de 300 passos. A asserção agora exige um passo por edição. |
| `anvil-close-native-ui` | Reprovado | Teste desatualizado | Aprovado | Resolução, zoom e Interagir foram para as Opções da prévia. |
| `anvil-detach-ui` | Reprovado | Teste desatualizado | Aprovado | Duplo clique entra na edição dos filhos. Desagrupar fica no clique direito. A exportação pede confirmação. |
| `anvil-movement-ui` | Reprovado | Teste desatualizado | Aprovado | Reaproveita `container-selection-ui`. |
| `anvil-pocket-area-ui` | Reprovado | Teste desatualizado | Aprovado | Dependia do perfil deixado por `official-install-ui`. Agora usa a base do ambiente e roda sozinho. |
| `anvil-selection-p0-ui` | Reprovado | Teste desatualizado | Aprovado | Mesma mudança de `anvil-detach-ui`. |
| `autosave-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `beta-interactions-ui` | Reprovado | Teste desatualizado | Aprovado | Exigia Chrome e servidor aberto à mão. Agora serve o build e usa Chrome ou Edge. Zoom pelas Opções da prévia. |
| `browser-ui` | Reprovado | Teste desatualizado | Aprovado | Mesmo ajuste do navegador. Tela Início, árvore de arquivos e confirmação de exportação atualizadas. |
| `button-animation-connection-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `clean-state-inspector-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `code-navigation-real-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `collection-bar-native-data-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `compound-presets-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `container-hover-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `container-profile-ui` | Reprovado | Ambiente | Bloqueado | Lê um texto anexado a uma sessão antiga. Motivo registrado pelo teste: Anexo de sessão antiga ausente: 1ab1142c-c9bd-4f87-b2c7-5072762d691c/Texto colado.txt. Defina STUDIO_ATTACHMENTS com a pasta que contém esse arquivo. |
| `container-selection-ui` | Reprovado | Teste desatualizado | Aprovado | Desagrupar no clique direito, exportação com confirmação e `keep_ratio:false` no fundo: imagem quadrada não preenche mais o retângulo. |
| `context-isolation-ui` | Reprovado | Teste desatualizado | Aprovado | Clicava em botão que agora mora em menu. Usa `runCommand`. |
| `contextual-fixes-ui` | Reprovado | Teste desatualizado | Aprovado | Modo Animação virou par Design e Animação, com `aria-pressed`. |
| `create-drag-ui` | Reprovado | Teste desatualizado | Aprovado | DES-22: Inserção rápida, sem `#move-stack`, guias desligadas no gesto e nada gravado em `examples/`. |
| `critical-interactions-ui` | Reprovado | Teste desatualizado | Aprovado | Seleção por área não roda em Interagir, de propósito. Câmera no lugar de rolagem. |
| `critical-real-ui` | Reprovado | Ambiente | Bloqueado | Depende do pack Play-Cam. Menus atualizados, sem execução aqui. Motivo registrado pelo teste: Arquivo real de add-on ausente: Play-Cam/Play Cam - RP/Play Cam v2 - RP. Defina STUDIO_REAL_ADDONS com a pasta que contém esse arquivo. |
| `draw-controls-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `editor-critical-ui` | Reprovado | Teste desatualizado | Aprovado | Seletores do CodeMirror trocados pelos do Monaco. |
| `editor-menu-ui` | Reprovado | Teste desatualizado | Aprovado | Monaco carrega sob demanda. O adaptador ActionForm só aparece em tela com `form_buttons`. |
| `editor-navigation-ui` | Reprovado | Teste desatualizado | Aprovado | Espera o Monaco e vai à definição com F12. |
| `editor-patch-ui` | Reprovado | Teste desatualizado | Aprovado | As mudanças chegam pelo modelo do Monaco, não por `editor.dispatch`. A asserção de patch mínimo continua. |
| `editor-v4-ui` | Reprovado | Teste desatualizado | Aprovado | Edição herdada grava na instância por padrão: o teste escolhe Editar definição compartilhada. Tela cheia é um botão do In Game. |
| `elements-ui` | Reprovado | Teste desatualizado | Aprovado | Simular outra propriedade abre um diálogo. |
| `embedded-ingame-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `enchanting-realms-fidelity-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `entities-ui` | Reprovado | Teste desatualizado | Aprovado | Ferramentas de prévia ficam em Ferramentas. |
| `entity-camera-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `external-data-ui` | Reprovado | Teste desatualizado | Aprovado | Clicava em botão que agora mora em menu. Usa `runCommand`. |
| `features-ui` | Reprovado | Teste desatualizado | Aprovado | Comandos em menu e árvore de arquivos. |
| `fidelity-identity-ui` | Tempo esgotado | Teste desatualizado | Aprovado | Travava em `save(true)` sem responder ao diálogo de compatibilidade. Usa `exportCopy`. |
| `flow-edit-ui` | Reprovado | Teste desatualizado | Aprovado | Reaproveita `container-selection-ui`. |
| `game-fullscreen-stability-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `grid-multi-detach-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `home-vanilla-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `hosted-web-smoke-ui` | Reprovado | Teste desatualizado | Aprovado | Mesmo ajuste do navegador. Espera a preparação antes de editar. |
| `hover-panel-ui` | Reprovado | Teste desatualizado | Aprovado | Ajuda fica no menu Ajuda. |
| `hud-save-probe-ui` | Reprovado | Ambiente | Bloqueado | Depende de `spire_of_echoes`. Motivo registrado pelo teste: Pack de terceiros ausente: spire_of_echoes/ui/hud_screen.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `hud-ui` | Reprovado | Defeito real | Aprovado | Defeito: os samples ligam o chat a `#editor_chat_visible` e o contexto não tinha valor. Corrigido em `src/context.js`. |
| `human-form-inspector-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `inherited-inventory-drawing-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `inspection-ui` | Reprovado | Teste desatualizado | Aprovado | Diagnóstico em painel recolhido. Qualidade pelas Opções da prévia. |
| `inspector-compact-heading-ui` | Reprovado | Teste desatualizado | Aprovado | A propriedade ganhou o botão Animar. |
| `installed-library-ui` | Reprovado | Ambiente | Bloqueado | Precisa de `STUDIO_INSTALLED_PACK`. Motivo registrado pelo teste: Defina STUDIO_INSTALLED_PACK com a pasta do resource pack instalado, usada só para leitura. |
| `installed-pack-proof-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/anvil_screen.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `interaction-ui` | Reprovado | Teste desatualizado | Aprovado | Interagir nas Opções da prévia, Monaco e zoom pela roda. Ctrl+roda agora revela camadas. |
| `internal-portable-contextual-ui` | Reprovado | Teste desatualizado | Aprovado | Modo Animação virou par Design e Animação. |
| `inventory-context-cycles-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `inventory-toggle-state-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `item-library-drag-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `live-resize-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `monaco-automatic-ui` | Reprovado | Teste desatualizado | Aprovado | `al` agora casa primeiro com `allow_clipping`. O teste digita `alp`. |
| `monaco-value-completion-ui` | Reprovado | Teste desatualizado | Aprovado | Com a base carregada, `#shown` casa com um binding real e o Tab aceitava a sugestão. O teste usa um nome sem colisão. |
| `multi-selection-ui` | Reprovado | Teste desatualizado | Aprovado | DES-22: a câmera substituiu a rolagem de `#viewport`. |
| `native-animation-performance-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `native-clip-probe-reference-ui` | Reprovado | Ambiente | Aprovado | Evidência antiga do RAR. Roda com `STUDIO_OLD_ARTIFACTS`, abrindo o pacote ao lado do manifesto. |
| `native-collection-bars-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `native-hover-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `native-inputs-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `navigation-ui` | Reprovado | Teste desatualizado | Aprovado | Duplo clique não ativa mais o controle. O teste usa Interagir e clique simples. |
| `new-presets-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `official-install-ui` | Reprovado | Ambiente | Bloqueado | Baixa do GitHub. Só roda com `STUDIO_NETWORK_TESTS=1`. Caminhos atualizados, sem execução aqui. Motivo registrado pelo teste: Defina STUDIO_NETWORK_TESTS com 1 para autorizar o download da biblioteca vanilla oficial pelo GitHub. |
| `offset-actionbar-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `onboarding-ui` | Reprovado | Teste desatualizado | Aprovado | Mesmo ajuste do navegador. O tutorial tem 12 passos, lidos do arquivo de idioma. |
| `open-preparation-ui` | Reprovado | Teste desatualizado | Aprovado | A árvore só lista o pack aberto. Usa `openVanillaFile`, o mesmo caminho do clique. |
| `ore-power-composed-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `ore-power-fidelity-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `ore-power-runtime-bindings-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `ore-range-ui` | Reprovado | Defeito real | Aprovado | Defeito: a regra geral de campos vencia o reset dos intervalos e impunha 32 px e padding de 8 px. Corrigido em `src/ore-workspace.css`. |
| `overhaul-ui` | Reprovado | Teste desatualizado | Aprovado | Modo padrão agora é Visual, Monaco e Ferramentas de prévia em menu. |
| `packaged-beta-ui` | Reprovado | Ambiente | Bloqueado | Precisa de `STUDIO_EXECUTABLE`. Motivo registrado pelo teste: Defina STUDIO_EXECUTABLE com o caminho do EXE portátil ou descompactado. |
| `palette-nine-zoom-ui` | Reprovado | Defeito real | Aprovado | Defeito: a regra de 22 px vinha depois e Tamanho das amostras não mudava a altura. Corrigido em `src/texture-palette-panel.css`. |
| `personal-beta-ui` | Reprovado | Defeito real | Reprovado | Dois achados. `#viewport` não sumia em `_ui_defs.json`: corrigido. A base continua sendo trocada por `@motion.motion_offset`: é D18, do escopo da frente heranca. |
| `pokecraft-source-ui` | Reprovado | Ambiente | Bloqueado | Depende de `pack.name`. Motivo registrado pelo teste: Pack de terceiros ausente: pack.name/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `pokemon-context-ui` | Reprovado | Ambiente | Bloqueado | Depende de `pack.name`. Motivo registrado pelo teste: Pack de terceiros ausente: pack.name/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `preparation-benchmark-ui` | Reprovado | Teste desatualizado | Aprovado | A árvore só lista o pack aberto. Usa `openVanillaFile`. |
| `preparation-parity-ui` | Reprovado | Teste desatualizado | Aprovado | A árvore só lista o pack aberto. Usa `openVanillaFile`. |
| `preparation-ui` | Reprovado | Teste desatualizado | Aprovado | Árvore de arquivos. |
| `preview-fidelity-diagnostics-ui` | Reprovado | Defeito real | Aprovado | Defeito: contêiner visível com tudo oculto não explicava a prévia vazia. Corrigido em `src/preview-diagnostics.js`. |
| `preview-options-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `progress-native-ui` | Reprovado | Teste desatualizado | Aprovado | Clicava em botão que agora mora em menu. Usa `runCommand`. |
| `progress-presets-ui` | Reprovado | Teste desatualizado | Aprovado | Mesmo ajuste do navegador. A tela Início cobre o editor. |
| `r32-authoring-workflow-ui` | Reprovado | Defeito real | Aprovado | Defeito: Ctrl+Shift+duplo clique abria Usos locais por cima da seleção. Corrigido em `src/app.js`. O Action Form virou conjunto de formulários e o teste foi atualizado. |
| `range-design-ui` | Reprovado | Defeito real | Aprovado | Mesmo defeito de `ore-range-ui`. |
| `real-addon-stability-ui` | Reprovado | Ambiente | Bloqueado | Depende de `BR_RP.zip`, `BR_BP.zip` e `Bedrock Ui+ Beta V0.5.zip`. Motivo registrado pelo teste: Arquivo real de add-on ausente: BR_RP.zip. Defina STUDIO_REAL_ADDONS com a pasta que contém esse arquivo. |
| `real-archives-ui` | Reprovado | Ambiente | Bloqueado | Depende de `BR_RP.zip` e `Bedrock Ui+ Beta V0.5.zip`. Motivo registrado pelo teste: Arquivo real de add-on ausente: BR_RP.zip. Defina STUDIO_REAL_ADDONS com a pasta que contém esse arquivo. |
| `real-pack-live-input-ui` | Reprovado | Ambiente | Bloqueado | Depende de `Bedrock Ui+ Beta V0.5.zip`. Motivo registrado pelo teste: Arquivo real de add-on ausente: Bedrock Ui+ Beta V0.5.zip. Defina STUDIO_REAL_ADDONS com a pasta que contém esse arquivo. |
| `recovered-factory-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. A evidência de recuperação existe no RAR. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `referenced-editing-ui` | Reprovado | Teste desatualizado | Aprovado | Editar definição compartilhada fica em Origem e herança. |
| `revision-tools-ui` | Reprovado | Teste desatualizado | Aprovado | Interações e ações virou Configurar novas ações e bindings, no painel recolhido. Lint pelo Monaco. |
| `scenario-animation-edit-cycles-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `scenario-animation-return-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `scenario-recovery-ui` | Reprovado | Teste desatualizado | Aprovado | Clicava em botão que agora mora em menu. Usa `runCommand`. |
| `selection-menu-ui` | Reprovado | Teste desatualizado | Aprovado | O realce no código exige o modo Dividido e o Monaco carregado. |
| `server-form-repair-ui` | Reprovado | Ambiente | Bloqueado | Depende de `OreUI_API_RP`. A evidência de recuperação existe no RAR. Motivo registrado pelo teste: Pack de terceiros ausente: OreUI_API_RP/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `sidebar-mouse-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `simulation-derived-editing-ui` | Reprovado | Teste desatualizado | Aprovado | Lia um anexo de outra máquina. Agora usa a fixture versionada `ore-power-minute-control.json` e roda em qualquer máquina. |
| `sprite-inspector-ui` | Reprovado | Teste desatualizado | Aprovado | Sair do modo Animação agora é Design. |
| `state-textures-ui` | Reprovado | Ambiente | Bloqueado | Depende de `pack.name`. Motivo registrado pelo teste: Pack de terceiros ausente: pack.name/ui/server_form.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `texture-access-inspector-ui` | Reprovado | Teste desatualizado | Aprovado | Árvore de arquivos. |
| `texture-editor-browser-ui` | Reprovado | Teste desatualizado | Aprovado | Mesmo ajuste do navegador. Árvore de arquivos. |
| `texture-infinite-canvas-ui` | Reprovado | Teste desatualizado | Aprovado | A roda informa coordenadas inteiras e o centro do teste era fracionário. |
| `texture-inspector-ui` | Reprovado | Teste desatualizado | Aprovado | Mesmo ajuste do navegador. `flip_book` explícito vence os metadados, como já fixa `sprite-native-playback.test.js`. |
| `timeline-event-connection-ui` | Reprovado | Teste desatualizado | Aprovado | Cada evento tem relógio próprio: o tempo do teste passou a contar a partir do evento. |
| `timeline-modes-ui` | Reprovado | Teste desatualizado | Aprovado | Sair do modo Animação agora é Design. |
| `tower-artifact-bindings-ui` | Reprovado | Ambiente | Bloqueado | Depende de `spire_of_echoes`. Motivo registrado pelo teste: Pack de terceiros ausente: spire_of_echoes/ui/hud_screen.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `tower-context-probe-ui` | Reprovado | Ambiente | Bloqueado | Depende de `spire_of_echoes`. Motivo registrado pelo teste: Pack de terceiros ausente: spire_of_echoes/ui/hud_screen.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `ui-smoke` | Reprovado | Teste desatualizado | Aprovado | Nome visível, árvore, Inserção rápida e coordenadas pela câmera. Ficou mais forte: a prévia de imagem deixou de ser opcional. |
| `ui-tester-grid-ui` | Reprovado | Ambiente | Bloqueado | Depende de `UI Tester RP`. Motivo registrado pelo teste: Pack de terceiros ausente: UI Tester RP/ui/jsonui_infinity_template.json. Defina STUDIO_RESOURCE_PACKS com a pasta que contém esse arquivo. |
| `universal-drag-ui` | Tempo esgotado | Teste desatualizado | Aprovado | Travava em `save(true)` sem responder ao diálogo de compatibilidade. Usa `exportCopy`. |
| `vanilla-hotfix-ui` | Reprovado | Ambiente | Aprovado | Evidência antiga do RAR. Roda com `STUDIO_OLD_ARTIFACTS`. |
| `vanilla-preset-preview-ui` | Reprovado | Base vanilla | Aprovado | Caía porque a base vanilla não era encontrada. Passa com BLD-02, sem mudança no teste. |
| `variables-definitions-ui` | Reprovado | Teste desatualizado | Aprovado | Clicava em botão que agora mora em menu. Usa `runCommand`. |
| `viewport-resize-ui` | Reprovado | Teste desatualizado | Aprovado | Mesmo ajuste do navegador. Enquadra a prévia antes de achar a alça. |
| `visual-editing-ui` | Reprovado | Teste desatualizado | Aprovado | Diagnóstico recolhido, Inserção rápida e Monaco. |
| `visual-tools-ui` | Reprovado | Defeito real | Aprovado | Defeito: abrir JSON inválido derrubava o render. Corrigido em `src/payload-context.js`. Captura pessoal trocada por imagem gerada e seletores do Monaco. |
| `worker-animation-ui` | Reprovado | Defeito real | Aprovado | Defeito: a amostra antiga ficava nas outras instâncias de uma animação compartilhada. Corrigido em `src/animation-workspace.js`. |
| `workspace-chrome-ui` | Reprovado | Teste desatualizado | Aprovado | Usava um pack real e a saída de outro teste. Agora cria o próprio pack e a própria imagem. |

## Defeitos reais corrigidos nesta etapa

- Abrir JSON inválido derrubava o render: `componentPayloads` lia `data.namespace` de documento sem dados. Coberto por `component-payload.test.js` e `visual-tools-ui`.
- Prévia vazia sem explicação quando todo o conteúdo de um contêiner visível estava oculto. Coberto por `preview-diagnostics.test.js` e `preview-fidelity-diagnostics-ui`.
- `display:block!important` vencia o atributo `hidden` de `#viewport`, então `_ui_defs.json` mostrava a prévia. Coberto por `personal-beta-ui`, que passa desse ponto.
- Tamanho das amostras da paleta não mudava a altura. Coberto por `palette-nine-zoom-ui`.
- Regra geral de campos impunha 32 px e padding de 8 px aos intervalos. Coberto por `ore-range-ui` e `range-design-ui`.
- Editar uma animação compartilhada só mudava a prévia do controle selecionado. Coberto por `worker-animation-ui`.
- Ctrl+Shift+duplo clique no código abria Usos locais por cima da seleção. Coberto por `r32-authoring-workflow-ui`.
- O chat simulado do HUD não aparecia com os samples atuais, que exigem `#editor_chat_visible`. Coberto por `hud-ui`.

## Pendências

| Teste | Situação | Motivo |
| --- | --- | --- |
| `personal-beta-ui` | Reprovado | A edição com Auto-key troca o `offset` base por `@motion.motion_offset`. D18 pede `anims` mantendo o valor base. O vínculo de animação é da frente heranca. Quando ela fechar, `animation-autokey-ui` precisa passar a exigir o mesmo. |

Os testes bloqueados por pack de terceiros tiveram caminhos e menus atualizados, mas isso só pode ser confirmado com os packs. Quem tiver `OreUI_API_RP`, `pack.name`, `spire_of_echoes`, `UI Tester RP`, `better_dogs`, Play-Cam ou os ZIPs reais deve rodá-los com as variáveis do README.

`official-install-ui` não rodou porque baixa do GitHub, fora do que esta revisão usa de rede.

## Como repetir

```bash
# A fila da máquina vale para qualquer execução em paralelo com o trabalho normal.
node scripts/run-all-ui-tests.mjs --fresh --concurrency=1 --out=artifacts/ui-infra
```

Sem `--fresh`, o que já está em `results.json` não roda de novo: serve só para retomar uma rodada interrompida.

O resumo separa aprovados, reprovados, tempo esgotado e bloqueados. Bloqueado não torna a execução vermelha. Variáveis de ambiente: seção Testes de interface e ambiente do README.
