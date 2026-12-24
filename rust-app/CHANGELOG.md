# 0.8.1-beta.3 — Platform Preview

- Package Windows x64, Debian amd64 and Android ARM64 from one source commit.
- Add Android document picking and persistent copies for JSON, JSONC and LANG.
- Validate Linux editor startup, fixture opening and readable preview zoom in WebKitGTK.
- Fix the preview zoom's themed contrast and verify the selected value on Windows.

# 0.8.1-beta.2 — Launch Notices

- Add offline Help documents for terms, privacy, accessibility, security and support in Portuguese, English and Spanish.
- Include the reviewed documents, resolved Windows dependency SBOM and available native notice texts in the distribution.
- Check Help keyboard access and packaged documents against source.

# 0.8.1-beta.1 — Form Source

- Require a recorded layout source for automatic form import. Unlinked form data is available for manual use.
- Resolve declared pack, version, JSON UI and root when reopening a linked form from the log.
- Preserve the selected registered screen while the log is refreshed.

# 0.8.0-beta.4 — Window Sync

- Keep Minecraft listed while minimized and preserve the preview size until the window is restored.
- Keep recorded Action Form and HUD imports available independently of window capture.
- Add a development-only probe for the versioned Mojang script debugger protocol.

# 0.8.0-beta.3

- Crop game captures to the actual client rectangle, removing visible side/bottom borders without scaling the game image. Reject stale frame geometry and clean temporary capture files on failure.

- Integrate the Rust application alongside the current legacy source without replacing it.
- Version the recovered frontend input and verify its complete inventory and SHA-256 before preparation.
- Keep command palette and menu organization modules in source instead of generated output.
- Reuse the existing isolated GNU toolchain or system Cargo; respect a caller-selected build cache.
- Include dependency manifests and license files in the source distribution.
- Isolate Windows launcher fixtures from PowerShell startup environment changes.

# 0.8.0-beta.2

- Identify JSON UI documents before selecting a ZIP library root; do not mistake nine-slice metadata in textures/ui for interface layouts.
- Reject metadata-only archives instead of registering them as a JSON UI library.
- Discover local interface files independently of visual window capture.
- Keep screenshot comparison collapsed until requested, while reading runtime records and window dimensions automatically.
- Show the correct truncated catalog count and clear stale file selection after changing the search.
- Disable provisional screen/world choices until discovery finishes; keep opening feedback neutral about unconfirmed world provenance.
- Allow choosing a world before choosing a screen, preserving its state if validation fails.

# 0.8.0-beta.1

- Expand the side texture canvas, retain pixel-sharp zoom, and fit the initial view in narrow windows.
- Keep texture edit actions at 28 × 28 pixels and allow touch scrolling through zoomed previews.
- Resolve the prepared application bundle from the generated HTML module URL.

- Keep Apply Texture and Cancel visible in a sticky action bar while the texture picker content scrolls, including short windows.
- Give an actually empty texture library explicit import/open-image actions; distinguish it from an active search or collection with no matches.
- Add regression coverage for empty sources, filtered results, responsive layout, and action availability in a constrained scrolling dialog.

# 0.7.15-beta.47

- Stop the active learning overlay when Home is opened; closing it also restores the document used by a temporary exercise. The menu audit now asserts tutorial cleanup before capturing other screens.
- Settings now opens with category navigation and a searchable list of existing preferences. Maintenance actions keep their original confirmation flow.
- Compact the Settings dialog to a 560 px desktop cap instead of filling the available 700 px; retain a 420 px minimum and viewport-bounded scrolling for smaller windows and longer categories.
- Capture all nine settings categories and test their accessible control names, keyboard navigation, search, and dialog fit at 1280×720, 1024×768, and 640×640.

- Local texture-saving milestone: Ctrl+S updates writable PNG/TGA files in place; Ctrl+Shift+S creates a separate copy and switches the editor to it.
- Protect read-only resources, detect external image/metadata changes, retain unsaved edits on write failure, and keep edits made during asynchronous saving dirty.
- Refresh saved texture pixels without rescanning the entire resource pack. Unchanged metadata files retain their original bytes.

- World imports now combine runtime bindings from a captured HUD/UI with Action, Modal, or Message form values only when both snapshots identify the same resource pack version, JSON UI file, and root control.
- Explicit form runtime bindings, title, body, submit, and controls keep precedence; generated empty defaults no longer hide matching UI snapshot values, and unrelated snapshots are ignored.
- The Vanilla UI picker now shows recognizable screen names (localized for Portuguese/English), removes internal `library-{UUID}` folder prefixes, and keeps the exact JSON path and source available below the label.
- Added regression coverage for matching and mismatched UI/form sources and for preserving form values.

# 0.7.15-beta.46

- Restored the slot artwork to the full 18×18 item-cell area, matching the inventory reference the user confirmed. Applied consistently in the main renderer and preview worker; recipe-book cells keep their own sizing.
- Added a regression test for full-size native inventory cells and intrinsic recipe-book cells.

# 0.7.15-beta.45

- Intermediate local build that reduced default `cell_image` backgrounds to 10×10. Superseded after the user confirmed the full-cell 18×18 reference.

# 0.7.15-beta.44

- Renamed duplicate nested headings in Exibir and Ajuda to “Painéis do editor” and “Recursos de ajuda”, with English localization.
- Added a regression assertion for the Help menu heading and regenerated the six-menu screenshot atlas.

# 0.7.15-beta.43

- The Exibir menu's long sections now start collapsed and can be expanded/collapsed on demand, reducing its initial height.
- Grouped seven related inspection actions in Ferramentas and four data/localization actions in Recursos while preserving their original commands.
- Added clear disclosure arrows and hover/focus styling to Exibir sections; UI regressions cover collapse/toggle behavior and preservation of grouped actions.
- Renamed the nested Exibir section to “Painéis do editor” (localized in English) to avoid repeating the menu title.

# 0.7.15-beta.42

- Grouped the crowded File menu into save options, exports, and create/import actions. Existing command handlers and keyboard shortcuts are preserved.
- Added a regression that checks the six-menu atlas and verifies every action remains available in the File menu groups.

# 0.7.15-beta.41

- Added a searchable command palette opened with `Ctrl+Shift+P` or its compact launcher. It searches the existing menu actions and runs their original handlers, avoiding duplicate command implementations.
- Added regression coverage for the shortcut, action discovery, search and dismissal.

# 0.7.15-beta.40

- The Minecraft open-UI importer now captures the visible Bedrock client area and displays the screenshot for side-by-side inspection. The capture is explicitly labeled as visual evidence only; it does not claim to identify the source JSON or runtime bindings.
- The packaged Windows regression verifies PNG dimensions and samples pixels from a real visible Minecraft window when available; malformed and null window handles are covered by Rust tests.

# 0.7.15-beta.39

- The in-game UI locator now catalogs nested JSON UI files from resource packs registered in the selected world and the installed vanilla library, instead of limiting discovery to a fixed list of common screen names.
- Added a filter for large screen catalogs and source labels for registered packs and vanilla files. The locator continues to state that file candidates do not prove which screen is currently active.
- Added regression coverage for nested add-on UI files, vanilla UI files, inactive packs, and unconfirmed runtime state.

# 0.7.15-beta.37

- World-based import now applies captured `MessageFormData` values to the selected `server_form.json` preview and labels the mapping as approximate. Generic HUD/UI snapshots continue to import their own runtime bindings.
- Added regression coverage for form-versus-HUD value routing in world imports.

# 0.7.15-beta.36

- Runtime and static `MessageFormData` captures now retain title, body and both button labels for simulator preview. Its `long_form` mapping is explicitly marked approximate until verified against Minecraft.
- Static `ModalFormData` import now selects the `custom_form` root; regression coverage protects the mapping.
- Added form-capture regression coverage and packaged Windows executable validation.

# 0.7.15-beta.35

- The Windows frontend preparation now fails if the Home screen's "Importar do jogo" action is missing or duplicated in the packaged UI bundle.
- Added packaged executable coverage and a screenshot for opening the importer from Home.

# 0.7.15-beta.34

- The importer now marks incomplete HUD/UI snapshots when bindings were omitted by the bridge and keeps them out of automatic exact-source import.
- Added a packaged regression confirming partial runtime data is labeled instead of appearing complete.

# 0.7.15-beta.33

- The Minecraft UI importer now polls Content Log every 1.5 seconds while open and can automatically import a form captured after the importer was opened.
- Concurrent Content Log reads are guarded, and polling stops when the importer closes.
- Added a packaged-executable regression for delayed captures and preserved JSON UI sources.

# 0.7.15-beta.31

- When Minecraft is open, one fresh captured Action or Modal Form with a single available `server_form.json` now opens automatically and applies its captured values. The importer does not claim that the JSON source was identified when the add-on did not register it.
- The importer now states when Minecraft is open but the current screen has no runtime capture in Content Log, instead of leaving an ambiguous empty capture state.
- Added regression coverage for safe single-form selection and the packaged auto-import flow.

# 0.7.15-beta.30

- The Minecraft menu importer can scan a selected development Behavior Pack with the AST analyzer and list Action, Modal, and Message forms without executing scripts.
- Statically provable titles, RawMessage bodies, button labels, icons, aliases, and literal collection counts can be applied to the preview. Runtime-dependent values are shown as explicit placeholders with their source location.
- Added regression coverage for repeated `form` variables, static and dynamic values, and generated button collections.

# 0.7.15-beta.29

- Importer accepts live addon-owned HUD/Action Bar snapshots with current binding values, lets the user choose between multiple registered JSON UI files, and imports exact form captures without requiring a visible Minecraft window.
- The Content Log reader distinguishes UI snapshots from form captures and keeps the existing form marker compatible.

# 0.7.15-beta.28

- Captured forms may register multiple JSON UI files. The importer resolves each file against the exact pack version and offers a screen choice when more than one is available.

# 0.7.15-beta.27

- The Import Open Minecraft UI command can open the JSON UI and its root control when the development addon records a unique pending form and the exact resource pack UUID, version and file. The editor applies the captured form data to its simulator.
- The local pixel comparison script accepts PNG captures with comparison metadata and exports the original images, an overlay, a heatmap and a difference report.

# 0.7.15-beta.26

- A Biblioteca Vanilla permite escolher Release ou Beta / Preview para a instalação oficial e a consulta manual.
- A abertura do app verifica a biblioteca oficial ativa e avisa sobre uma versão mais recente do mesmo canal antes de iniciar a atualização.
- As opções dos menus, os textos dos seletores e as linhas de diagnóstico agora seguem a margem inicial de leitura. Os ícones dos botões continuam centralizados.

# 0.7.15-beta.25

- O painel **Importar menu aberto do Minecraft** localiza arquivos JSON UI por menu e pela pilha registrada de um mundo selecionado. A biblioteca Vanilla serve de fallback e conflitos de origem são indicados.
- A leitura da área útil da janela do Minecraft permite calibrar as dimensões lógicas do preview com o fator GUI informado.
- Um Behavior Pack de desenvolvimento pode registrar chamadas aos formulários no Content Log. O painel preserva os dados originais e aplica os bindings disponíveis dos formulários Action e Modal.
- O mapa de formulários diferencia funções e variáveis homônimas por escopo e apresenta escolhas quando o destino de uma rota é ambíguo.
- A Biblioteca Vanilla recupera contagem de interfaces, texturas e tamanho de índices legados e retoma a ativação ao reabrir o painel.

# 0.7.15-beta.23

- Validação do cache de dependências percorre as camadas diretamente e compara identidade de valor/origem sem criar arrays temporários ou serializar dados por referência. O cache continua invalidando quando a ordem ou a origem de uma camada usada muda. O ganho de latência ainda não foi confirmado por A/B.

# 0.7.15-beta.22

- Labels agora preservam os espaços escritos e o recuo depois de quebras manuais. Quebras automáticas removem somente os espaços separadores, mantêm cores/formatação e dividem palavras longas em limites de grafema com hífen.
- Na prévia Rust, o ajuste de fundo nativo fica restrito aos itens dentro de `item_cell`; células auxiliares do livro de receitas mantêm o tamanho declarado.

# 0.7.15-beta.21

- Corrigido o tamanho visual dos slots vanilla: o fundo da célula agora acompanha o `item_cell` (18×18 no inventário comum), em vez de usar os 10×10 intrínsecos da textura. Regra aplicada à prévia principal e ao worker.
- Comparação feita contra o executável pré-Rust Electron 0.7.14-beta.3, com o mesmo `inventory_screen.json`, biblioteca vanilla e escala de 150%.

# 0.7.15-beta.20

- Zoom inicial em 150%, igual à escala da referência Electron 0.7.14-beta.3. Esse ajuste de escala não corrigia o tamanho intrínseco dos fundos dos slots; a correção visual está na beta.21.

# 0.7.15-beta.19

- A prévia abre em 100% para mostrar mais da interface e reduzir o corte dos inventários; o zoom continua ajustável e o botão Ajustar permanece disponível.

# 0.7.15-beta.18

- Renderização de textura volta ao comportamento das primeiras builds: no modo automático, mantém pixel art nítida em zoom ≥ 100% e suaviza a redução abaixo de 100%, evitando slots serrilhados/minúsculos na prévia.
- Removida a imposição incorreta do estado escuro dos slots; a tela volta a respeitar o binding vanilla `#container_item_background` e o perfil da plataforma.

# 0.7.15-beta.13

- Importação persistente de pastas e arquivos: associa BP/RP pelas dependências, restaura fontes ao reabrir e reaproveita extrações idênticas. Remover fonte não apaga o addon.
- Idioma das receitas visível na biblioteca; nomes traduzidos na lista e seleção de idioma persistida. Inspector usa ícones compactos com detalhes ao passar o mouse.
- Gerador de receitas acessível diretamente no cabeçalho.
- Uma imagem de cada receita exporta PNGs individuais. Exportar tudo gera GIF por receita com variações e PNG para receitas estáticas, respeitando filtros e conferência antes de salvar.
- GIF explícito não depende do formato escolhido anteriormente. Editor JSON UI abre a exportação em GIF quando a reprodução/animação está ativa.
- Variações grandes são divididas em arquivos limitados por quadros e pixels, preservando todas as alternativas sem reduzir a resolução.
- Opções de nomes no hover ao estilo Minecraft e legenda permanente abaixo da receita, inclusive nos arquivos exportados.
- Combustíveis vanilla ampliados, respeitando itens carregados e minecraft:fuel dos addons. Texturas carried_textures são priorizadas nos ícones de blocos.
- Indexação paralela limitada, traduções carregadas sob demanda, skin e imagens reutilizadas com cache limitado e decodificação compartilhada.
- Teste real com as 21 receitas do Secret Passages, associação BP/RP, traduções, modelos e exportações; originais preservados.

# 0.7.15-beta.12

- Crafting Preview Studio integrado a Ferramentas, com Explorer/preview/Inspector, painéis ajustáveis, filtros avançados e um menu único de exportação.
- Preview somente leitura: slots imóveis, sem edição de tamanho/posição; estações limitadas ao tipo e tags da receita, preservando a grade 3×3 exigida.
- Nine-slice e fontes locais, somente o recorte de crafting; perfis de bancada, fornalha, cortador de pedras, poções e ferraria adaptada. Ícones 3D em 256×256, exportação padrão 4× e cerca com dois postes.
- Tags vanilla versionadas e separadas entre itens/blocos; tags personalizadas dos addons, combustíveis declarados e rotas ordenadas de poções nas variações.
- PNG/WebP/GIF/APNG, lotes e spritesheets com prévia final antes de salvar e cancelamento sem gravar arquivos.
- Gerador separado de receitas com catálogo vanilla/addon, grade editável, validação no Rust, conferência e exportação de um novo JSON.
- Home aceita PNG/WebP/JPEG, preserva capturas ao reabrir, recupera cache e resolve ícones/metadados do pack correto. Capturas reais empacotadas e diagnósticos de imagens.
- Limitações de modelos, tintas, estações e catálogos incompletos documentadas em CRAFTING_PREVIEW.md; não representa conclusão integral do port.

# 0.7.15-beta.11

- Labels começam no topo à esquerda por padrão; `text_alignment` explícito continua respeitado. Âncoras posicionam o controle sem mudar implicitamente o alinhamento do texto.
- A instalação automática das fontes invalida as medidas de texto anteriores, evitando palavras sobrepostas e espaços menores que o glifo real.
- A preparação em segundo plano recebe uma única fonte por família, priorizando a fonte instalada do jogo sobre a substituta CSS.
- Regressões cobrem espaços simples, duplos e triplos, formatação, quebras de linha e alinhamento sem alterar o JSON.

# 0.7.15-beta.10

- Design system central inspirado na Ore UI, com cabeçalhos e controles escuros no tema escuro e variante clara preservada.
- Navegação, campos, abas, menus, diálogo de recursos, texturas e estrutura compartilham tokens e estados de foco/seleção.
- Configurações organizadas por linha, eliminando labels encostadas e alinhando os controles à direita.
- Movimento reduzido respeitado; limites de diálogos e contraste de controles planos revisados.
- Matriz documentada separa o tema Ore UI do futuro editor DDUI e da substituição de menus vanilla.

# 0.7.15-beta.9

- Labels com várias linhas centralizados verticalmente como o texto de uma linha, mantendo o alinhamento horizontal.
- Monitor de recursos reaproveita metadados do diretório no Windows e evita construir/ordenar catálogos JSON a cada varredura.
- Indexação inicial mostra a quantidade de arquivos lidos e o total.
- Testes do renderer distribuído, equivalência dos snapshots e validação no executável.

# 0.7.15-beta.5

Ao exportar um pack com novas definições de UI, o catálogo _ui_defs.json já salvo no pack agora recebe apenas as entradas necessárias. Comentários, formatação externa à lista, propriedades desconhecidas, ordem existente e codificação UTF-8/BOM/UTF-16 são preservados. A exportação mantém o arquivo original do projeto intacto.

Validação: seis testes específicos do catálogo e roundtrip de exportação/importação MCPACK nos quatro formatos de texto; suíte core e compatibilidade sem falhas. O cenário atual do addon PC foi revalidado com quatro janelas independentes e arraste sem editar o JSON. Perfis temporários dos testes ficam fora do projeto.

O port continua parcial e usa WebView2 no Windows. Esta versão corrige a exportação do catálogo; não declara equivalência completa com o runtime do Minecraft.

# 0.7.15-beta.4

- Paleta contínua com saturação/brilho, matiz, transparência e entrada CSS/HEX/RGBA; permite guardar cores no perfil.
- Reabrir a paleta imediatamente remove o diálogo anterior sem duplicar campos.
- Edições de propriedades de filhos herdados usam overrides locais pequenos, evitando copiar irmãos que não foram editados.
- Editor HTML/CSS com salvamento, backup adjacente e prévia sem scripts; compatibilidade Ore UI parcial.

Validação: oito cenários de paleta no navegador; quatro fluxos nativos de CSS/Undo/HTML/backup; quatro verificações nativas de herança com 160 textos, crescimento de 57 caracteres, Undo exato e reabertura após encerrar o processo; doze regressões de herança/modificações e quatro de espaços no renderer. Os fluxos específicos de edição foram executados na build debug. O pacote release foi extraído fora da árvore fonte e validado com abertura, fontes automáticas, leitura, salvamento, conflito externo, biblioteca, recuperação e Monaco, sem erros de página ou requisição.

Esta é uma pré-release de uma migração parcial. A interface continua HTML/JavaScript no WebView2; não é uma GUI inteiramente nativa em Rust. Não há comprovação de equivalência de todas as funcionalidades. O benchmark anterior não deve ser atribuído automaticamente a esta versão. Veja PROGRESSO.md.
# 0.7.15-beta.17

- Prévia começa sem a grade de edição e preserva a nitidez pixel-art no modo automático, inclusive em zoom abaixo de 100%.
- Guias estruturais iniciam desativadas em perfis novos; a visibilidade continua disponível no controle da prévia.

# 0.7.15-beta.32

- Vanilla UI library entries now display the installed Bedrock Samples version and readable file names instead of opaque library IDs.
- Improved the library browser layout so file names and source versions remain visible in narrow cards.

# 0.7.15-beta.38

- The Open Files and Changes activity now lists every open tab and marks which ones have unsaved changes.
- Added packaged UI regression coverage for saved and modified tabs.
