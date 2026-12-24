# Bedrock UI Manager — Animation Curves (0.8.3-beta.7)

- Inspect the selected keyframe segment as a value or velocity graph. The velocity graph displays direction, acceleration and easing in units per second.
- The graph uses the editor's existing sampler. Viewing velocity leaves the project and the exported JSON unchanged.

---

# Bedrock UI Manager — Mobile Textures (0.8.3-beta.6)

- Import a single image from a selected image control and apply it to the editable copy of an imported Resource Pack on Android.
- The mobile texture editor gives the canvas the full width, keeps Save and Apply in the footer and puts layers and nine-slice options behind a separate button.

---

# Bedrock UI Manager — Mobile Editing (0.8.3-beta.5)

- The mobile JSON editor uses the space above the on-screen keyboard and restores Split mode when the keyboard closes.
- The Done button leaves JSON editing. Mobile panels keep their Close button within the visible area, and Android Back dismisses the topmost panel or dialog.

---

# Bedrock UI Manager — Custom Controls (0.8.3-beta.4)

- Open Settings → Shortcuts and controls to remap or disable editor shortcuts and restore defaults. The editor checks for conflicts before saving changes.
- Choose the middle or right mouse button to drag the preview camera. A right click still opens the context menu. The texture editor has a separate mouse preference.

---

# Bedrock UI Manager — Languages, Textures and Vanilla Updates (0.8.3-beta.3)

- Resolve official Vanilla versions through Mojang’s public feed if the GitHub API is unavailable. Official asset downloads can fall back to the tagged GitHub source archive.
- Check for upgrades at startup and periodically, preserving the installed channel. The manual check refreshes the official catalogue.
- Choose Brazilian Portuguese, English, Spanish, French, German, Italian, Japanese or Polish in Settings or on the welcome screen. The language also applies to the learning center, diagnostics and dynamic interface messages. Restart the app to refresh Monaco’s existing editor widgets after switching languages.
- Open one image directly, or drag it into the app. Edit it as a texture, save a layered project or export a PNG. The standalone workflow can save a PNG outside a pack.

---

# Bedrock UI Manager — Mobile Pack Import (0.8.3-beta.2)

- Android imports ZIP, MCPACK or MCADDON from the system picker. When a bundle contains multiple Resource Packs, the editor opens the first one, as on desktop.
- The imported Resource Pack keeps its UI, textures and language files together. Edits are saved to the app's working copy, and the last imported pack is restored on restart.
- Opening a pack during startup waits for the saved resource sources to finish restoring, so a previous pack cannot replace the new selection.
- The shared archive importer streams extraction and applies one budget across the outer and nested archives.
- The experimental Import from Minecraft command is hidden in regular builds while in-game import is being validated.

Android pack export and in-game integration remain in development. Windows requires WebView2. The Windows ZIP is unsigned, and the ARM64 APK uses the private beta signing certificate.

---

# Bedrock UI Manager — Mobile Vanilla (0.8.2-beta.1)

- Android puts Home, Open, Save and Vanilla in a touch toolbar accessible from the home screen and editor. Warnings are available in their own bottom panel.
- Android can install official Bedrock Samples and choose stable or Preview releases. The library shows download and extraction progress and supports cancellation while installation is running.
- Installed vanilla UI files are protected. Save a copy to edit them without overwriting the library.

Android pack management and in-game runtime integration remain in development. The Android APK uses the existing private beta signing certificate.

---

# Bedrock UI Manager — Platform Preview (0.8.1-beta.3)

## Features

- Windows x64 and Debian/Ubuntu x64 desktop editions.
- Android ARM64 private beta for individual JSON UI documents. Import JSON, JSONC or LANG into app storage, edit and save the copy, and reopen it from Recents.
- Help → App information includes localized terms, privacy, accessibility, security and the Discord support contact.

## Fixes

- Preview zoom keeps its selected value legible in light and dark themes, including fractional fitted scales.

## Compatibility and limitations

Windows requires Microsoft Edge WebView2. Linux uses WebKitGTK 4.1. Android uses Android System WebView. Android pack management, Minecraft runtime integration and advanced desktop-oriented workflows are outside the Android beta scope. Window capture from Minecraft is a Windows feature. Windows ZIP is unsigned. The Android beta uses a test signing certificate for direct installation. Feature parity, public legal review and assistive-technology coverage remain in progress.

## Downloads

Use the package matching your operating system. Compare its SHA-256 with the attached checksums.

---

# Bedrock UI Manager — Launch Notices (0.8.1-beta.2)

Help now provides offline terms, privacy, accessibility, security and support notices in Portuguese, English and Spanish. The Windows package includes the same documents, a Windows dependency inventory and native license texts available from the dependency cache.

This private beta is a public-launch review candidate. It requires Windows x64 and WebView2, ships in an unsigned ZIP and still needs broader accessibility and distribution review.

# Bedrock UI Manager — Form Source (0.8.1-beta.1)

## Fixes

Automatic Action Form import follows the layout source recorded by the addon. When a record contains form values without a layout reference, the editor keeps the values available and asks the user to choose the layout. Opening a linked record uses its registered pack, version and root. Refreshing the log retains the selected screen of a linked record.

## Compatibility

This improvement applies to records published by development addons. Direct access to the active form of an uninstrumented game remains under investigation. Windows x64 requires WebView2 and the accompanying loader DLL. The ZIP package is unsigned.

# Bedrock UI Manager — Window Sync (0.8.0-beta.4)

## Fixes

Minecraft stays listed while minimized. The editor keeps its current preview size and re-enables calibration and image comparison when the game window is restored. Existing form and HUD records can still populate the simulator independently of window state.

## Development and compatibility

Source includes a local probe for the Mojang script debugger protocol. The probe is a developer diagnostic separate from the application. Automatic import of the active form and its original values on an uninstrumented game session remains under investigation. Screen captures are available for visual comparison.

Windows x64 requires WebView2 and the accompanying loader DLL. This build is distributed as a ZIP and is unsigned.

# Bedrock UI Manager — reproducible source integration (0.8.0-beta.3)

## Fixes

- Capture the actual Minecraft client rectangle using physical window/client geometry, removing side and bottom borders without scaling. Validate resized-frame limits before allocating the cropped texture and clean temporary files on errors.

## Improvements

- Keep the Rust application beside the current Electron source without overwriting it.
- Prepare the embedded frontend from versioned, SHA-256-verified inputs; an old installed EXE is no longer needed.
- Keep frontend extensions in source and use either the existing isolated GNU toolchain or system Cargo.
- Package the committed repository as source, preserve existing delivery directories, and record commit identity in the Windows distribution.
- Verify bundled Script API declarations against the official npm archives and retain license/provenance notices.

## Compatibility and known limitations

Windows x64 is the validated platform. WebView2 and the accompanying loader DLL are required. There is no installer or signing certificate. The recovered compiled frontend remains a transitional input; source-level parity with the separate Electron application is not claimed.

This integration retains the previous library, texture canvas and importer changes. Exact runtime bindings still require authorized development instrumentation; a screenshot is not proof of an active vanilla JSON file or internal bindings. Mobile and Linux packages are not included.

## Previous release evidence

The following results describe the prior beta.2 delivery, not validation of beta.3. Current evidence accompanies each distribution separately.

# Bedrock UI Manager — library and importer build (0.8.0-beta.2)

## Fixes

- Select the resource-pack root of official ZIP samples from JSON UI and pack structure, rather than mistaking a larger textures/ui metadata folder for interface layouts.
- Reject texture-metadata-only archives; handle nested resource_pack folders and JSONC/BOM input with bounded inspection.
- List local UI files independently of screenshot capture. Visual comparison is optional and collapsed until requested.
- Choose a world before selecting a screen, preserve the chosen screen where available, and clear stale candidates when searching or returning to the placeholder.

## Validation status

The Rust library suite passed 49 tests; one existing manual timing benchmark remains ignored. The final Windows production executable passed the native importer checks, including opening an editable JSON UI while window capture is unavailable, disabling provisional choices during discovery, clearing stale candidates, Action/Modal/Message forms, HUD snapshots and arbitrary captured bindings.

The Windows ZIP was extracted and executed outside the source tree: 25 smoke checks passed, with no page errors or failed requests. Artifact hashes and final-package verification records accompany the local build. WebView2 and the accompanying loader DLL are required; no installer or signing certificate is configured.

The installed official samples library was repaired and activated after checking the layout and texture paths: 206 JSON UI files and 8,471 textures. The previous library was preserved. The final executable opened start_screen.json from this library with the start_screen@common.base_screen root and 206 instantiated controls. These checks prove file discovery and opening; they do not prove visual equality with the game.

Existing malformed libraries need the Repair action. A vanilla menu without runtime instrumentation still does not expose a confirmed active-file identifier or all runtime bindings. Automatic import of arbitrary vanilla screens remains incomplete. Public-release and full fidelity/UX gates remain open.

## Previous texture workflow build (0.8.0-beta.1)

## Improvements

- Show the selected texture in a larger pixel-sharp canvas in the side inspector, with zoom and the existing pixel grid.
- Keep the full texture visible at the initial zoom on narrow windows; allow touch scrolling when enlarged.
- Keep the image-edit pencil at 28 × 28 pixels instead of stretching it to the height of the texture card.
- Keep Apply Texture and Cancel visible in the scrolling texture dialog.
- Explain empty libraries and filtered results separately, with contextual actions to add images.
- Prepare the JavaScript bundle referenced by the generated HTML rather than choosing a potentially stale asset.

## Validation status

The source UI regression passed 14 checks. The Windows x64 production build succeeded using the existing isolated GNU toolchain. The extracted Windows package ran outside the source tree and passed 25 checks, including the texture canvas, keyboard focus, narrow viewports and zoom scrolling, with no page errors or failed requests.

The UI collector recorded 39 areas across 1366×768, 1024×768 and 640×640 viewports (133 PNG captures including scroll sections). These use an isolated synthetic test pack; they do not prove Minecraft rendering fidelity or a complete UX/accessibility audit. This is a local private-beta candidate. GitHub/Discord publication is pending.

## Earlier Settings navigation improvements (0.7.15-beta.47)

Settings has category navigation and a search field for its existing preferences. Category switching supports the keyboard and keeps destructive maintenance behind its existing confirmation. This build also includes the earlier texture-saving improvements described below.

## Improvements and fixes

- Opening Home now dismisses the active tutorial spotlight and safely returns from a temporary training document. Regression checks keep the tutorial from obscuring the Home and other audited screens.
- Settings now caps its desktop height at 560 px (down from 688 px in the previous captured build), with bounded scrolling for smaller windows and longer categories. The regression covers all nine categories and the 1280×720, 1024×768, and 640×640 viewports.
- Save writable PNG/TGA textures directly with Ctrl+S. Save As uses Ctrl+Shift+S and switches the document to the newly saved PNG copy.
- Preserve transparency, dimensions, unknown metadata and unsaved changes on failures. Detect externally changed images and metadata before replacing files.
- Update the texture preview without reindexing the entire pack. Keep edits made during saving pending.
- Keep Save, Save As, layered-project saving and Export separate.

## Compatibility and limitations

Windows x64; WebView2 runtime and the accompanying loader DLL are required. No installer or signing certificate is configured. Protected assets are never overwritten. The complete visual redesign, native TGA export options, backup-policy integration for image documents and an all-screen UX audit remain unfinished. Individual file replacement is atomic; image and metadata replacement is not a crash-atomic multi-file transaction.

## Previous release notes (0.7.15-beta.16)

## Melhorias desta beta

- Inicialização deixa de monitorar recursivamente a biblioteca Vanilla somente leitura. Packs editáveis continuam monitorados; o teste de regressão confirma que alterações externas neles ainda são detectadas.
- A resolução de dependências e o preparo da primeira cena passam a ocorrer em paralelo ao carregar arquivos, e a preparação de texturas usa lotes maiores.
- Contornos de depuração dos controles começam desativados e o zoom inicial do preview fica em 200%, deixando interfaces pixel art mais nítidas e legíveis.
- A versão exibida no rodapé e no onboarding agora acompanha a versão real da build durante o empacotamento.
- Texturas ausentes deixam de cobrir a prévia com um xadrez rosa; recebem um placeholder neutro com aviso visual, enquanto o diagnóstico continua informando o caminho que falhou.
- Verificação local com menus Vanilla complexos: depois do cache, inventário (835 controles) reabre em ~0,6 s e HUD (132 controles) em ~0,6 s; primeira abertura do inventário ficou em ~1,7 s. São medições nesta máquina, não garantias para outros PCs.

## Validação desta beta

- Regressão Rust `watcher_skips_immutable_vanilla_library_but_keeps_editable_packs`: aprovada.
- `cargo fmt --check`: aprovado.
- Smoke de editor com arquivos vanilla complexos, trocas de abas, zoom e salvamento: aprovado sem erros de página; save ~20 ms.
- O xadrez magenta continua sendo um indicador de textura ausente/erro. A referência específica do arquivo `bem_vindo.json` da captura ainda precisa ser reproduzida para identificar qual caminho de textura está inválido.

Esta beta adiciona o Crafting Preview Studio e um gerador separado de receitas, reorganiza a interface e corrige o carregamento de imagens na Home. O aplicativo continua usando backend Rust/Tauri com interface WebView2; não é uma migração de toda a interface para widgets nativos Rust.

## Crafting Preview

- Explorer, preview e Inspector com painéis ajustáveis/recolhíveis, filtros avançados e ícones reais das receitas.
- Preview somente leitura: slots não podem ser movidos. A seleção de estação é limitada ao tipo e às tags da receita; uma espada de bancada não vira receita de fornalha ou de inventário 2×2.
- Região de crafting sem inventário do jogador, nine-slice e fontes locais, perfis de estações e ícones 3D em 256×256. Escala padrão de exportação 4× e ajuste do canvas ao redimensionar a janela.
- Variação de tags personalizadas/vanilla, combustíveis do addon/alternativas vanilla e rotas de poções derivadas das receitas carregadas.
- PNG/WebP/GIF/APNG, lotes e spritesheets. O arquivo final é mostrado antes de salvar; cancelar a conferência não grava arquivos.

## Gerador e Home

Em **Mais opções → Gerador de receitas**, pesquise itens vanilla ou do addon, preencha/arraste para a grade, confira a prévia e exporte um novo JSON validado. As receitas originais não são modificadas.

A Home aceita thumbnails PNG/WebP/JPEG, preserva as capturas ao reabrir arquivos, recupera cache e resolve o ícone do pack correto. Inclui capturas reais das ferramentas e diagnósticos para imagens ausentes.

## Limitações

O preview é adaptado e ainda não possui validação pixel-perfect de todos os itens e estações. Molang, modelos animados, poly_mesh, algumas tintas/aliases de itens e parte de item_visual não estão completos. A referência de tags é versionada; combustíveis e rotas de poções não representam um catálogo completo de todas as versões. Consulte CRAFTING_PREVIEW.md e TAG_REFERENCE.md.

O port integral e a otimização geral do aplicativo continuam em desenvolvimento. Esta release não afirma que todas as solicitações estão concluídas.


## Validação desta build

71 testes do núcleo Rust, 24 da biblioteca desktop (um benchmark manual ignorado), Clippy sem avisos e 23 verificações funcionais do executável release passaram. Os fluxos incluem quatro tamanhos de janela, slots imóveis, exportações finais, variação real de combustível, gerador e imagens da Home.
# Bedrock UI Manager Rust — 0.7.15-beta.47

## Highlights

- The Vanilla UI browser now shows readable screen names in Portuguese and English, hides internal `library-{UUID}` prefixes, and keeps the exact JSON path and source available in the row details and tooltip.
- World imports can combine captured form values with HUD/UI runtime bindings only when the pack UUID, pack version, JSON UI file, and root control match. Values explicitly captured from the form take precedence; unrelated screen data is ignored.
- The Import Game flow continues to refresh the Minecraft Content Log while open and can list captured Action, Modal, Message, HUD, and other instrumented UI snapshots.

## Validation

- Rust release test suite passed.
- Vanilla UI label tests passed for known Portuguese/English screens, unknown filenames, and the prepared Rust frontend bundle.
- Packaged Windows executable passed the native form-capture flow for Action/Message forms, HUD snapshots, source selection, and preservation of original JSON files.
- The packaged ZIP integrity and SHA-256 checks passed; the distributed folder was launched outside the source tree.
- A live Minecraft window was not open during this validation, so no in-game screenshot comparison was performed.

## Known limitations

- Screenshot capture reports visible pixels only. It does not prove the active JSON UI source or reveal vanilla runtime bindings. Runtime values are available when the game/add-on emits supported Content Log snapshots.
- This Windows distribution is a folder/ZIP containing `Bedrock UI Manager Rust.exe` and `WebView2Loader.dll`; it is not a standalone single-file executable. No installer or digital signature is included in this build.

# Bedrock UI Manager Rust 0.7.15-beta.16
# Bedrock UI Manager — Texture library usability beta (0.8.0-beta.1)

## Improvements

- Keep Apply Texture and Cancel visible at the bottom of the texture picker while its contents scroll, including a constrained short-window regression case.
- Distinguish a genuinely empty image library from an empty search or collection and show relevant next actions only for the empty-library state.
- Preserve the manual JSON texture-reference workflow and the existing Apply/Cancel behavior.

## Validation

- Texture workflow UI regression: 13 checks passed, including empty library, filter reset, responsive layout, and visible sticky actions in a short dialog.
- Packaged Windows release smoke test: pending final build and verification.

## Known limitations

- The complete 39-area UX audit, Minecraft-to-preview fidelity comparison, accessibility review, legal/licensing review, and public-release gates remain open.
- This release target is a Windows x64 portable package with WebView2; the current packager does not produce an installer. GitHub and Discord publication are not included until the private destination and authorized channel can be confirmed.
