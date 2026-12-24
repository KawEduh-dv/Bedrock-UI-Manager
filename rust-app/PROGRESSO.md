# Progresso da reconstrução

## 0.8.3-beta.9 — Paleta Ore e hierarquia de ações

A paleta Ore usa a base cinza do dossiê, uma faixa superior clara, verde para a ação de criação do projeto, ações secundárias cinza e superfícies de formulário com contraste por estado. O início, as configurações e controles de diálogos compartilham essas regras. Estrato, Cobre e Ametista continuam disponíveis. O canvas do projeto e o editor de código mantêm seu tratamento próprio.

## Tipografia e componentes inspirados em Ore UI

O kit entregue para revisão contém 39 áreas auditadas e duas referências complementares de fontes. A interface adota as fontes Minecraft Seven e Ten quando instaladas; Pixelify Sans e Jersey 10 são alternativas livres para as plataformas sem as fontes do jogo. As alternativas têm cobertura dos acentos de português e espanhol. Elas acompanham as licenças OFL. As fontes do Minecraft continuam sendo adquiridas localmente. Os controles escuros usam superfícies neutras, contraste de estados e bordas retas. A navegação móvel de configurações ocupa uma única faixa rolável para liberar espaço para o conteúdo. A ferraria exibe o título inteiro em até duas linhas ao lado do martelo.

## 0.8.3-beta.8 — Paletas e prévia de receitas

Paletas Ore, Estrato, Cobre e Ametista convivem com os modos claro e escuro. A escolha persiste entre sessões e está disponível em Configurações no menu móvel.

O mundo local `QA UI Manager - Receitas` foi usado para conferir bancada, fornalha, cortador de pedras, ferraria e suporte de poções no Bedrock 26.71. A área exportada mantém somente a composição da receita. A ferraria usa o tamanho e o espaçamento dos slots observados no jogo. A fonte Pixel Perfect é carregada a partir da instalação estável do Bedrock no Windows. As receitas de poções resolvem identificadores modernos e valores legados conforme a [referência do Minecraft Creator](https://learn.microsoft.com/en-us/minecraft/creator/documents/create-custom-potions?view=minecraft-bedrock-stable).

Em 30 consultas aquecidas da receita de baú com oito ingredientes por tag, a mediana no executável Windows passou de 7,1 ms na Beta 7 a 4,5 ms na candidata Beta 8. Dez mudanças de zoom deixaram de redesenhar o canvas. Esses valores descrevem o ensaio do Crafting Studio. As demais ferramentas e as builds de cada plataforma têm validações próprias.

## Experience Update — Configurações e rastreabilidade

A build local `0.7.15-beta.47-settings-navigation` adiciona categorias e busca às opções existentes. A referência foi a busca de preferências do VS Code. O antes está em `<local-audit-output>` e o depois em `artifacts/rust-migration/settings-navigation-1280.png` e `settings-search-1280.png`. O fluxo de recuperação passa de procurar numa lista vertical para digitar “recuperacao” ou abrir a categoria correspondente. Todos os 24 fluxos passaram no EXE extraído, incluindo Ctrl+S de texturas, busca e foco por teclado, cancelamento da manutenção e verificação geométrica em 1024×768, 1280×720 e 640×640. A comparação indica melhoria de descoberta e layout. Avaliação ponderada e leitor de tela continuam abertos.

Build Windows x64 em `builds-prontas/0.7.15-beta.47-settings-navigation/`, sem assinatura e dependente do WebView2 e da DLL fornecida. SHA-256 do EXE `8dbb8389da7d37df541e260ff5a99b9a0c78241068f398f565a37779b8ab008f`. ZIPs e hashes conferidos. Sem publicação pública. O checklist de 64 itens e o inventário técnico inicial estão em `docs/development/COMPLIANCE_MATRIX.md`. O guia independente de 20 seções não foi localizado nos anexos disponíveis.

## Passo de UX — Biblioteca de Texturas (2026-11-26)

A auditoria da tela real encontrou nomes de textura comprimidos em cartões estreitos e uma galeria que reservava altura desnecessária com poucos resultados. Os cartões agora mostram o nome do arquivo sem prefixo de pasta, mantêm a referência completa no tooltip, limitam o texto a duas linhas legíveis e deixam a galeria crescer até o limite de rolagem apenas quando há conteúdo. A tela empilha galeria e detalhes em janelas estreitas. A Biblioteca lateral de itens agora muda de duas colunas para uma quando estreita, com ícone maior e rótulo legível; os dados e gestos dos slots permanecem intactos. Regras permanentes de UX foram adicionadas ao `AGENTS.md`.

Referências consultadas: [VS Code](https://code.visualstudio.com/docs/editing/getting-started/userinterface) para editor central e barras laterais; [Blockbench](https://blockbench.net/wiki/guides/blockbench-overview-tips/) para painéis contextuais por modo; [LibreSprite](https://libresprite.dev/docs/interface/) para canvas com ferramentas/paleta/timeline acessíveis; [Ore UI da Mojang](https://github.com/Mojang/ore-ui) como infraestrutura e identidade, sem tratar o repositório como uma biblioteca pronta de widgets visuais do jogo.

Validação: `node scripts/test-texture-workflow-ui.cjs` passou em 10 verificações, 0 erros de página; a cobertura reportada é somente do script de integração da Biblioteca de Texturas. O smoke test do executável release passou em 19 fluxos, sem falhas de página ou requisições; ZIPs e hashes passaram na verificação, e o portátil extraído fora da árvore fonte executou o mesmo smoke test com saída 0. A janela aberta manualmente confirmou `0.7.15-beta.47`. Capturas de teste: `artifacts/rust-migration/native-texture-collections.png` (executável release com pack de fixture) e `artifacts/rust-migration/texture-workflow/texture-collections.png` (fixture Chromium); não são capturas do Minecraft. Build local: `builds-prontas/0.7.15-beta.47-ux-texture-inventory/`; EXE SHA-256 `3e62593d423ecebe17d473d7d2e0565968c5c1c62d2e73e7677bfb8c531fdaf3`. O redesign geral e a auditoria do restante das telas não estão concluídos.

## Lote 0.7.15-beta.44 — títulos internos dos menus

Auditoria das capturas beta43 encontrou headings redundantes dentro de Exibir e Ajuda. Agora se chamam “Painéis do editor” e “Recursos de ajuda”, com rótulos equivalentes em inglês; o teste E2E verifica a seção de Ajuda e regenera o atlas dos seis menus. Validação: `node scripts/rust-task.cjs test --release` passou; `node scripts/test-rust-ui.cjs --release` passou nos 18 fluxos sem erros/requisições; ZIPs e hashes conferidos e portátil extraído e executado fora da árvore fonte. Teste adicional com Minecraft realmente aberto passou: janela 1920×1009, GUI 3; Content Log e análise estática aplicaram título, corpo, botões e ícone; HUD ofereceu escolha entre dois JSON UI; snapshot parcial foi marcado; JSONs originais permaneceram intactos. Evidências do importador e da captura do jogo em `artifacts/rust-migration/delivery/0.7.15-beta.44/`. EXE em `builds-prontas/0.7.15-beta.44-menus-help-labels/`; atlas em `artifacts/rust-migration/menu-atlas-beta44/`. Nenhuma release foi publicada.

## Lote 0.7.15-beta.43 — menus recolhíveis

As seções herdadas de Exibir deixam de forçar todos os painéis abertos; agora começam recolhidas, podem ser alternadas e exibem setas/estados de foco explícitos. Ferramentas agrupa os sete comandos de inspeção e Recursos agrupa quatro ações de dados/localização. Os mesmos botões/handlers são movidos, sem recriação. Validação: `node scripts/rust-task.cjs test --release` passou; `node scripts/test-rust-ui.cjs --release` passou com 18 fluxos, sem falhas nem requisições; o pacote portátil foi extraído e executado fora da árvore fonte, hashes e ZIPs foram verificados. Capturas dos seis menus principais: `artifacts/rust-migration/menu-atlas-beta43/`. EXE local em `builds-prontas/0.7.15-beta.43-menu-organization/`; não foi publicada uma release.

## Lote 0.7.15-beta.42 — grupos no menu Arquivo

O menu Arquivo tinha 19 ações em sequência. As ações relacionadas agora ficam nos grupos recolhíveis “Mais opções de salvamento”, “Exportar” e “Criar e importar”; ações frequentes continuam no nível principal. Os botões originais foram movidos sem substituir handlers ou atalhos. Validação beta42: `cargo test --release`; 18 fluxos no EXE sem erros/requisições; atlas dos seis menus verificou as 12 ações agrupadas; teste de importação confirmou formulários/HUD e captura WGC real 1920×1009 com 435 cores amostradas. Evidências em `artifacts/rust-migration/menu-atlas-beta42/` e `artifacts/rust-migration/delivery/0.7.15-beta.42/`. Essa reorganização é parcial: os outros menus ainda requerem avaliação e mudanças próprias.

## Lote 0.7.15-beta.41 — paleta para encontrar ações

Adicionada uma paleta pesquisável por `Ctrl+Shift+P`, com botão compacto no desktop e no layout estreito. Ela lê as ações já expostas pelos menus, filtra nome/categoria, mostra atalhos separados e chama o handler existente; não duplica a lógica das ações. Validação Beta 41: `cargo test --release` passou; o teste empacotado passou nos 17 fluxos sem erros de página/requisição, incluindo descoberta, busca, Escape, fonte do jogo e layout. O teste do importador voltou a passar no EXE Beta 41: captura real PNG 1920×1009 com 459 cores amostradas, formulários, HUD/Action Bar e preservação dos arquivos. Captura da paleta em `artifacts/beta41-command-palette.png`. A reorganização completa dos menus e o inventário de todas as telas ainda precisam de marcos próprios.

## Lote 0.7.15-beta.40 — captura visual da janela Minecraft

O importador do jogo agora captura e exibe a área cliente de uma janela Bedrock visível no Windows usando Windows Graphics Capture, incluindo o conteúdo DirectX quando o editor cobre a janela. O backend valida novamente o identificador e o processo `Minecraft.Windows.exe`, limita dimensões/memória e não lê memória do jogo. A imagem serve para comparação visual; não afirma qual JSON ou bindings estão ativos.

Validação beta40: `cargo check --release --locked`, testes Rust em release, pacote ZIP, hashes e execução fora da árvore fonte passaram. O teste do EXE cobriu início/importador, captura tardia de formulário, análise estática, calibração da janela real de `1920 × 1009` em GUI 3, importação vinculada, Action Form, HUD/Action Bar, captura parcial e MessageFormData. A captura visual retornou PNG `1920 × 1009` com 414 cores amostradas durante esta execução; o jogo estava no menu principal v26.65. Evidência: `artifacts/rust-migration/delivery/0.7.15-beta.40/minecraft-window-capture.png`. Isso confirma captura de pixels, não identificação do JSON nem dos bindings vanilla em runtime. Installer não foi gerado por não haver fluxo de instalador Windows configurado nesta distribuição; o ZIP portátil contém EXE e `WebView2Loader.dll`.

## Lote 0.7.15-beta.39 — catálogo completo de JSON UI por mundo

O localizador deixou de depender somente de onze nomes comuns de tela. Ao selecionar um mundo, ele indexa arquivos `.json` em qualquer subpasta `ui/` dos Resource Packs registrados e da biblioteca vanilla disponível, agrupa caminhos equivalentes sem diferenciar maiúsculas/minúsculas e mostra origem/registro. Um filtro limita a lista renderizada a 250 opções por vez, mantendo busca pelo catálogo completo. Links simbólicos, caminhos fora do pack, profundidade excessiva e catálogos acima dos limites são recusados ou reportados. O catálogo não afirma qual tela está ativa nem a precedência efetiva em memória. Regressão Rust cobre tela aninhada de addon, UI vanilla, pack inativo e estado runtime não confirmado. Ainda não é importação universal por inspeção direta do estado interno do Minecraft.

## Lote 0.7.15-beta.38 — abas abertas e alterações

A atividade “Arquivos abertos e alterações” agora lista todas as abas e identifica cada uma como salva ou com alterações não salvas; o resumo mostra as duas contagens. Isso remove a mensagem enganosa de que não havia arquivo aberto quando havia abas limpas. A navegação entre arquivos continua usando o documento original já aberto. Regressão adicionada ao teste da interface empacotada; validação da build Beta 38 pendente.

## Lote 0.7.15-beta.37 — roteamento consistente de valores na importação pelo mundo

A busca de arquivo pelo mundo deixava de aplicar `MessageFormData` ao abrir `server_form.json`, apesar de os dados já terem sido capturados. A importação agora encaminha todos os tipos de formulário para o layout de formulário e mantém snapshots genéricos para HUD e outras telas; o caso de mensagem exibe o aviso de prévia aproximada. Validação: 16/16 regressões direcionadas; teste do EXE Beta 37 percorreu importação vinculada, Action Form, HUD, captura parcial e MessageFormData, confirmando preservação do JSON de origem. A captura de teste é sintética e valida o caminho Content Log → simulador; não confirma a aparência da Message Form dentro do Minecraft. É um avanço do importador universal, não uma conclusão do restante da meta.

## Lote 0.7.15-beta.36 — captura de MessageFormData e raiz de ModalFormData

Capturas de `MessageFormData` preservam título, corpo e os dois rótulos dos botões no simulador, inclusive aplicação manual de dados de runtime. O uso de `long_form` é marcado como aproximação: a fábrica vanilla instalada não contém `message_form`, e o mapeamento ainda precisa de confirmação visual no Minecraft. A análise estática de `ModalFormData` seleciona `custom_form` em vez da raiz de Action Form. Regressões unitárias e teste do EXE cobrem os fluxos do importador. Este lote avança o importador dentro do objetivo maior de fidelidade e melhorias contínuas; não encerra o restante do roadmap.

## Lote 0.7.15-beta.35 — contrato do atalho na tela Início

A preparação do frontend interrompe o empacotamento caso o botão **Importar do jogo** desapareça ou apareça duplicado no bundle da tela Início. O teste do EXE abre a tela Início, valida o botão, clica nele e confirma a abertura do importador; a captura fica em `artifacts/rust-migration/delivery/0.7.15-beta.35/home-import-button.png`.

## Lote 0.7.15-beta.34 — transparência de snapshots parciais

O importador agora identifica explicitamente capturas de HUD/UI em que a ponte omitiu bindings por limite, nome inválido ou valor não serializável. A importação automática já excluía esses snapshots; o painel agora também deixa a limitação visível para impedir que dados incompletos pareçam exatos. Regressão do EXE verifica a indicação e confirma que a seleção não converte a captura parcial em importação automática.

## Lote 0.7.15-beta.33 — captura tardia e janela real do Bedrock

O importador relê o Content Log a cada 1,5 s enquanto permanece aberto, impede leituras simultâneas e encerra o timer ao fechar. O teste do EXE começa sem captura, publica um formulário depois que o painel já abriu e confirma a importação automática. Também verifica formulário estático, valores de Action Form, HUD/Action Bar, múltiplos arquivos JSON UI e preservação byte a byte dos originais. O teste isola `APPDATA` e `LOCALAPPDATA` para nunca consumir os logs pessoais do Minecraft instalado.

Experimento no Windows com Minecraft UWP `1.26.6501.0` em execução: a enumeração nativa reconheceu a janela real com área cliente de `1920 × 1009`; a calibração de GUI 3 calculou `640 × 336` para a prévia. Isso valida detecção e dimensões, não o conteúdo da tela. O controle CUA foi negado para essa janela; portanto não foi possível identificar o menu aberto nem comparar seus pixels ou bindings vanilla. Não classificar importação universal de telas vanilla como concluída.

## Lote 0.7.15-beta.23 — validação do cache

A validação do grafo compara diretamente o alvo e cada camada candidata (nome, identidade do valor e origem), sem `JSON.stringify`, arrays mapeados ou segunda busca por referência. O gerador do frontend distribuído aplica a mesma regra às referências comuns e à raiz. Testes focados: 12/12 passaram; bundle passou em `node --check`; executável Release recompilado. O teste do pacote também passou: abertura pronta em 3,6 s, 16 fluxos, sem erros de página ou requisições.

A/B válida dos pacotes, em chamadas separadas e com caminhos de executável conferidos: beta22/beta23 abriram a biblioteca de 3.757 arquivos em 7.157/7.175 ms. Reabrir o inventário complexo (835 controles) levou 527/543 ms; preparar, 139/147 ms. Reabrir o HUD levou 626/593 ms; preparar, 190/184 ms. Os resultados variam por poucos milissegundos e não demonstram ganho consistente de latência. A beta23 mantém a validação de origem mais forte e reduz alocações temporárias, mas não deve ser anunciada como aceleração.

## Lote 0.7.15-beta.22 — texto e fidelidade de células

Quebra de linhas dos labels atualizada no renderer do app e no frontend distribuído: espaços repetidos e indentação após quebras explícitas são preservados; espaços usados apenas como separador de quebra automática não duplicam a distância visual; palavras longas são quebradas por grafema sem perder cores. Fundos nativos só preenchem a área de `item_cell`, preservando as dimensões próprias de células auxiliares como o livro de receitas.

Validação: 5 cenários do renderer distribuído, 7 regressões de texto/células, 10 casos de alinhamento/topo do label e 16 verificações da interface no executável portátil passaram. ZIPs íntegros e hashes conferidos. Captura beta22 a 150% confirma células 18×18 e grade 2×2 sem ampliação.

Linha de base de desempenho em uma execução com a biblioteca vanilla (3.757 arquivos): abertura pronta em 7.580 ms; a primeira troca para inventário complexo (835 controles, 18 texturas) levou 1.623 ms, com 1.224 ms de preparação. Reabrir a mesma tela levou 574 ms, com 154 ms de preparação e nenhuma textura nova. É uma medição inicial, sem comparação A/B nem mediana; reduzir o custo percebido de abertura de telas continua pendente.

Higiene de armazenamento: 9,4 GiB (10,0 GB) de caches `target/debug` e `target/release` gerados pelo Cargo foram removidos depois de copiar e validar o executável portátil beta22. Fontes, DLLs, builds versionadas e evidências de comparação foram preservadas. A release beta22 está disponível localmente em `builds-prontas`; não foi publicada no GitHub porque a árvore de trabalho contém alterações acumuladas ainda sem revisão conjunta.

## Lote 0.7.15-beta.21 — correção de fidelidade do inventário

Comparação reproduzida no Electron 0.7.14-beta.3 e Rust beta20, com `inventory_screen.json`, biblioteca vanilla e zoom de 150% iguais. O Rust media `textures/ui/cell_image` pelo PNG de 10×10; o jogo e o Electron exibem o fundo usando o tamanho do `item_cell`. A regra foi corrigida na prévia principal e no worker. A regressão verifica fundos nativos no tamanho do `item_cell` e preserva o dimensionamento de imagens comuns. Beta21 compilada e validada no executável portátil: 16 verificações da interface passaram, sem erros de página ou requisições; ZIPs e SHA-256 conferidos. Captura comparativa: `artifacts/rust-migration/inventory-electron-0.7.14-vs-rust-beta21-150.png`.

## Lote 0.7.15-beta.13 — executável validado

Fontes BP/RP persistidas, associação por manifest, cache de arquivos importados, remoção sem apagar originais e restauração ao reiniciar. Nomes traduzidos na lista, idioma visível e persistido, Inspector compacto e gerador no cabeçalho. Exportação estática individual por receita ou lote misto PNG/GIF, prévia antes de salvar, GIF explícito, divisão de animações grandes em partes e opções de hover/legenda permanente. Ícones usam carried_textures quando declarado. Catálogo de combustíveis ampliado, incluindo componentes dos addons; 261 opções nas fontes locais de teste, sem inferir que todo bloco inflamável seja combustível.

Validação no executável release: 21 receitas reais do Secret Passages, RP associado ao BP, nomes traduzidos, modelos próprios, estações corretas, 42 PNGs em dois lotes e dois GIFs de 40 quadros distintos com tag controlada, inclusive legenda permanente. Os packs originais permanecem byte a byte idênticos. Os testes de GIF do editor e timeline salvaram pelo backend nativo com bytes idênticos à captura, seis quadros distintos e transporte/JSON intactos. A suíte funcional do Crafting passou nas 25 verificações em debug. Núcleo: 79 testes; biblioteca desktop: 25 testes e um benchmark manual ignorado. Clippy estrito passou.

Desempenho: indexação paralela limitada e ordenada, dicionários de idioma sob demanda, skin reutilizada e decodificação de imagens compartilhada em cache LRU limitado. No ensaio isolado com 3.760 arquivos locais, a mediana da etapa de indexação caiu de 2.435 ms (serial) para 562 ms (8 workers), em três repetições intercaladas por configuração e cache de arquivos aquecido. Esse ganho de aproximadamente 77% pertence à etapa de indexação, não representa ganho equivalente na abertura total do app. O portátil foi extraído fora do projeto: 15 verificações passaram, sem erros de página/requisições; hashes e ZIPs conferidos. O atlas visual registra 20 capturas, os seis menus principais e nove ferramentas. Ainda faltam estados internos de diálogos; não declarar atlas exaustivo nem versão mobile pronta. Comparação de ponta a ponta continua separada do microbenchmark.

Continuam pendentes a paridade integral do port, o editor completo de DDUI/Forms, tintas e geometrias complexas do runtime e otimização geral de todas as telas. Esta release é beta, não certificação de compatibilidade integral com Minecraft.


## Lote 0.7.15-beta.12 — executável validado

Crafting Preview Studio integrado em Ferramentas, com Explorer/preview/Inspector, filtros, painéis ajustáveis, menu único de exportação e gerador separado de receitas. O preview importado é somente leitura: slots imóveis, tags/tipo restringem as estações e não há opção de transformar uma receita de bancada em fornalha ou inventário 2×2. Fundo nine-slice, fontes locais, recorte de crafting 176×83 sem inventário do jogador, ícones 3D 256×256 e exportação padrão 4×.

PNG/WebP/GIF/APNG, lote e spritesheet têm conferência do arquivo final antes de salvar. Variações incluem tags declaradas, combustíveis importados e vanilla conhecidos, e rotas ordenadas de poções presentes nas fontes. O gerador valida e exporta um novo JSON sem alterar o addon. A Home aceita PNG/WebP/JPEG, preserva/restaura capturas e metadados, encontra o pack_icon correto e inclui capturas reais das ferramentas.

Evidência: 71 testes do núcleo Rust passaram; 24 testes da biblioteca desktop passaram, com um benchmark manual ignorado. Clippy estrito sem avisos. O executável release passou em 23 verificações funcionais, incluindo quatro tamanhos de janela, ausência de corte do canvas no ajuste, slots imóveis, JSON original intacto, PNG idêntico à composição, GIF/APNG animados, cancelamento sem escrita, reinício com presets, combustíveis alternando visualmente, autoria/exportação de receita e imagens da Home. Onze regressões do aplicativo também passaram (histórico, instalação/cancelamento vanilla, draggable e reset).

As comparações 3D são regressões automatizadas e não certificam todos os modelos contra o jogo. CRAFTING_PREVIEW.md enumera os limites reais: parte de item_visual, tintas/aliases, modelos animados/Molang/poly_mesh, catálogo completo de combustíveis/rotas por versão, atualização incremental e resolução personalizada. O port integral, o projeto amplo de DDUI/Forms e a otimização geral continuam pendentes. Prioridade seguinte: medir os gargalos reais de abertura/telas JSON UI, texturas, menus e salvamento após estabilizar o preview.

## Lote 0.7.15-beta.11 validado

Labels começam no topo à esquerda por padrão; `text_alignment` explícito continua disponível, e âncoras não inferem alinhamento do texto. A centralização vertical introduzida na beta.9 foi revertida conforme a correção do requisito do usuário.

O problema de palavras sobrepostas foi reproduzido no executável beta.10: uma palavra de 52,22 px avançava apenas 41,63 px. A instalação automática de fontes não invalidava todas as medidas feitas anteriormente. Agora os caches de texto são limpos ao concluir a instalação. O worker recebe uma única face por família, priorizando a fonte instalada em vez da substituta CSS.

Validação: 54 testes JavaScript e 15 verificações nativas passaram. A sonda do executável mediu 101 avanços reais entre trechos, incluindo 52 grupos de espaços, fontes Seven/Five/Ten, espaços simples/duplos/triplos, cores, negrito e quebras de linha; erro máximo 0.000000 px. Renderizar os labels preserva o JSON. O portátil extraído fora do projeto passou nas 15 verificações; ZIPs íntegros e hashes conferidos.

## Lote 0.7.15-beta.10 validado

Design system central em `ore-design-system.css`, aplicado ao renderer real sem migrar de framework. Preferência explícita do usuário: superfícies escuras no tema escuro; a variante clara usa os tokens claros. Cabeçalho, navegação, seções, campos, botões, menus, texturas, recursos e estrutura têm adaptadores compartilhados. Configurações agora usam uma opção por linha, com controles à direita.

Build release passou nas quinze verificações nativas, sem erros de página/requisição. Atlas no executável compilado: editor, seis menus principais e quatro diálogos (Configurações, Estrutura, Texturas, Recursos), sem injeção de CSS. Vinte combinações de viewport lógico (1280×720 até 2560×1440) e escala de dispositivo (1/1,25/1,5/2) passaram nos limites do documento e do diálogo de Configurações. É emulação CDP, não alteração da escala do desktop Windows. Capturas em `artifacts/ore-ui/before/` e `native-beta10/`. Ainda faltam o restante do atlas e teste de todas as telas auxiliares: não declarar redesign completo.

O portátil foi extraído e executado fora do projeto: quinze verificações passaram; integridade dos dois ZIPs e hashes conferidos. Quarenta e sete testes JavaScript passaram. O novo pedido de editor multiformato DDUI/Forms/Vanilla Studio foi lido e registrado em `ORE_UI_SUPPORT_MATRIX.md`. A beta.10 não entrega esse editor nem exportação DDUI; o HTML/CSS existente continua sendo protótipo. Próxima prioridade funcional: DDUI verificado pelos tipos/API, com modelo versionado, preview interativo, presets/bindings e exportação real. Nenhum teste in-game dessa nova capacidade foi realizado.

## Lote 0.7.15-beta.9 validado

O monitor de recursos usa os metadados das entradas de diretório no Windows, evitando montar/ordenar um catálogo JSON e consultar cada caminho novamente a cada varredura. Os filtros, diretórios ignorados e limites de profundidade/quantidade continuam aplicados. Teste de equivalência compara nomes, tamanhos e timestamps com o algoritmo anterior; criação/remoção e mudanças externas continuam cobertas. Comparação manual inicial no perfil de teste sem otimizações: mediana de 2.038 ms para 287 ms em três pares, com snapshots idênticos. Isso mede a varredura, não a abertura completa do app.

Labels com múltiplas linhas agora centralizam o bloco inteiro na altura do elemento, preservando esquerda/centro/direita, espaçamento e correção da linha de base da fonte. Nove testes do trecho real do renderer preparado: seis reproduziram a falha antes, nove passaram depois. A indexação inicial informa arquivos lidos/total por lote; três testes verificam progresso, erros e preservação do status de outras operações. Quarenta e sete testes JavaScript aprovados. Quinze verificações no executável release passaram, incluindo o alinhamento por coordenadas reais de desenho e captura visual; o mesmo teste de alinhamento falhou no executável beta.8. Nenhum erro de página/requisição. Clippy all-targets com -D warnings e formatação aprovados; 24 testes Rust desktop passaram, e o benchmark manual ignorado por padrão foi executado separadamente.

Comparação da inicialização com vanilla completa e duas telas pequenas: três execuções por versão, perfis novos, caches do Windows compartilhados. Mediana beta.8: 16.309 ms; beta.9: 13.687 ms (redução observada de 16,1%). Registro inicial de monitoramento: medianas 5.002,5 ms e 304 ms. A primeira beta.8 levou 53.953 ms, demonstrando variabilidade; não generalizar esse resultado para inicialização fria ou packs arbitrários. Portátil extraído fora do projeto passou nas quinze verificações; integridade dos dois ZIPs e hashes conferidos. Núcleo: 12 testes; compatibilidade: 13, sem falhas. A migração continua parcial; inicialização fria e desempenho em packs complexos seguem como pendências.

## Lote 0.7.15-beta.8 validado

Registros idênticos de monitoramento reutilizam o snapshot existente; documentos já cobertos por uma pasta não provocam leituras duplicadas. Novas pastas/documentos ganham uma linha de base sem absorver alterações externas pendentes. Duas regressões foram reproduzidas antes da correção e passaram depois. Comparativo isolado com duas telas pequenas e vanilla completa: beta.7 teve mediana de 4,02 s; o executável final da beta.8 teve 0,28 s. Registro repetido: 1.915,5 ms contra 6,9 ms. A abertura inicial desta sequência passou de 18,3 s para 58,3 s sob carga/caches não controlados e permanece pendente de investigação; não classificar a inicialização completa como resolvida. Hash do executável medido igual ao do QA nativo.

Seletor de texturas com coleções Do projeto/Recentes/Favoritas/Vanilla/Todas, preferência de coleção, referência/dimensões/origem legíveis e detalhes técnicos recolhidos. Oito fluxos de navegador passaram; importação de pasta fica agrupada e a coleção importada aparece selecionada ao concluir. Ações de imagem têm rótulos legíveis. Nova opção de ZIP de UI/dependências usa o planejador existente de dependências; pack completo permanece separado. Quatorze verificações nativas passaram na primeira build do lote, incluindo imagem usada/metadados presentes e duas imagens não referenciadas ausentes do ZIP UI. Pack completo preservou as imagens não relacionadas. Os ajustes finais foram revalidados no executável: coleções, rótulos de ações, prefixo de importação agrupado e detalhes técnicos recolhidos. Quatorze verificações nativas sem erros de página/requisição. Rust desktop: 23 testes; núcleo: 12; compatibilidade: 13; Clippy all-targets com -D warnings e formatação aprovados. ECC 2.2.3 instalado fora do app e aplicado à revisão/validação, sem dependência de execução no produto. Portátil extraído fora do projeto passou as quatorze verificações; hashes e integridade dos ZIPs conferidos.


## Lote 0.7.15-beta.7 validado

Arraste pela alça no painel Estrutura do arquivo, com linha de inserção antes/depois, movimentação entre irmãos e uma única operação de desfazer. Setas mantidas como alternativa. Trocas de pai continuam na hierarquia de controles. Testes puros cobrem movimentação por vários irmãos, comentários, duplicações, fronteiras e grupos diferentes; 32 testes JavaScript e nove fluxos de navegador passaram, incluindo cancelamento ao soltar fora da árvore. Pacote portátil extraído fora da árvore fonte: onze fluxos aprovados, ZIPs íntegros e hashes conferidos. Onze fluxos no executável real passaram, incluindo arraste com ponteiro, linha de inserção e desfazer único, sem erros de página/requisição. O teste agora escolhe uma porta CDP exclusiva e informa a porta pelo ambiente de teste, evitando se conectar a outra sessão aberta; o timeout anterior foi identificado como uma conexão à janela errada, não como validação da beta.7.

Observação isolada com vanilla completa: beta.5 abriu em 50.007 ms e salvou em 22,3 ms; beta.6 abriu em 26.005 ms e salvou em 33,9 ms. Uma execução sequencial por build, sujeita a caches e ordem: não atribuir percentual causal à correção LANG. A abertura completa permanece lenta. Registro separado em artifacts/rust-migration/beta5-beta6-full-vanilla-observation.json.


## Lote 0.7.15-beta.6 validado

Novo painel Estrutura do arquivo integrado à ponte da interface, listando definições e propriedades fora da prévia, busca em grupos recolhidos, ordenação de objetos/listas, desfazer e refazer. A movimentação usa os trechos originais do JSON, preservando comentários, BOM e campos desconhecidos. Arquivos inválidos, somente leitura e grupos com chaves duplicadas são protegidos. Cinco testes unitários específicos, sete fluxos de navegador e dez verificações na build Windows release passaram. O painel e o desfazer exato foram exercitados na janela real, com linhas de hierarquia presentes e nenhum erro de página/requisição. Abertura da fixture mínima em 5,3 s; isso não representa o tempo de inicialização com vanilla completa. Catálogos LANG excluídos dos passes JSON desnecessários; ganho de abertura completa ainda não medido. O ZIP portátil foi extraído fora do projeto e passou os dez fluxos nativos; hashes e integridade dos dois ZIPs conferidos.


## Retomada — indexação e organização (13/11/2026)

Correção em desenvolvimento: catálogos LANG não entram mais no parser JSON durante a descoberta de itens nem no processamento de arquivos sobrescritos. Aplicada ao fonte local e à preparação do renderer Rust. Regressão reproduzida antes; 25 testes passaram depois, incluindo execução do método real de rebuild do renderer preparado e quatro casos de reorganização de controles. Ainda sem novo executável ou medição de ganho na abertura completa.

Reorganização: mover controles declarados antes/depois/dentro de outros está implementado. O painel dedicado para ordenar todas as definições foi implementado na beta.6 e validado no executável; as linhas visuais da árvore também foram confirmadas no pacote.


## Lote 0.7.15-beta.5 validado

Exportação do catálogo com inserções localizadas, preservando comentários e codificação. Seis testes específicos e 13 cenários de compatibilidade passaram. Build release e pacote portátil validados fora da árvore fonte: fontes, leitura, salvamento, backup, conflitos, recuperação, Monaco e exportação do catálogo sem perda de comentários/UTF-16. O mesmo teste reproduziu a falha na beta.4 e passou na beta.5. ZIPs e hashes conferidos. A comparação de desempenho anterior não foi repetida nem atribuída a esta versão.

## Lote 0.7.15-beta.4 em validação

- Paleta contínua de saturação/brilho, matiz, transparência, entrada CSS/HEX/RGBA e cores guardadas. Oito cenários no navegador passaram, incluindo reabertura imediata sem duplicar os controles.
- Edição esparsa integrada ao renderer distribuído: alterar um filho herdado não copia toda a árvore de scroll. Teste real com 160 textos aumentou o JSON em apenas 57 caracteres, preservou a definição externa e desfez exatamente o original.
- Salvamento dessa alteração e reabertura após encerrar o processo mantiveram os 160 textos e apenas um alterado, com `.bak` adjacente. Doze testes de regressão de herança/modificações passaram.
- Editor HTML/CSS com prévia isolada sem scripts e backup já passou quatro fluxos nativos na build debug. Compatibilidade Ore UI permanece parcial.
- Pacote otimizado, QA fora da árvore fonte e publicação GitHub só devem ser classificados como prontos quando seus relatórios forem gerados. A versão não representa conclusão integral do port.

Estado: build Windows release compilada e testada; migração parcial, com pendências de equivalência. A comparação de desempenho está registrada separadamente em `BENCHMARK.md`.

## Evidências concluídas

- Executável localizado, identificado, hash calculado e ASAR extraído separadamente.
- Diferenças com o backend local identificadas; 19 métodos novos na distribuição.
- Interface original iniciada em perfil isolado e captura registrada; nenhum erro de página observado nessa inicialização.
- Backend recuperado analisado estaticamente com REA; limitações retidas no relatório.

## Implementação e validação

- Backend Rust, janela Tauri e adaptação dos 59 métodos da API.
- Arquivos, identidade, codificação, backup, conflitos externos e autorização por sessão.
- Pastas, referências, recentes, biblioteca do usuário e recuperação de rascunhos.
- Criação de packs; importação ZIP/MCPACK/MCADDON; exportação para pasta ou ZIP.
- Imagens PNG/JPEG/TGA, snapshots, hashes, importação e texturas derivadas.
- Aquisição automática de 21 fontes da instalação do jogo, seleção de Five v3/Seven Pixel Perfect/Ten, TTF/OTF/WOFF/WOFF2 e fallback oficial para Seven/Ten. As três famílias foram carregadas e verificadas no WebView.
- Paletas Lospec, bibliotecas vanilla e editor externo implementados; não foram validados integralmente.
- Recursos monitorados por varredura periódica; encerramento com salvamento ou descarte.

## Equivalência ainda pendente

- Limpeza seletiva do cache WebView2 e limpeza de cópias importadas com rastreamento de alterações.
- Escolha de papel para fontes sem identificação; fonte oficial de download de Five não confirmada.
- Links/junctions e validação completa de todas as associações RP/BP; descoberta por UUID e versão já implementada, incluindo dependência reversa do addon PC.
- Importação com seleção de múltiplos packs e reabertura de cópia alterada pelo hash do arquivo original.
- Compatibilidade completa dos detalhes de exportação e do catálogo `_ui_defs` quando já contém comentários e novas definições.
- Migração de preferências/localStorage/bibliotecas do perfil Electron. Fontes são adquiridas automaticamente do jogo.
- Instância única, todas as associações de arquivo e integrações específicas do Windows.
- Conversão de bancos de som FSB e todos os casos de áudio vanilla.
- Validação visual e funcional de todos os painéis, atalhos, animações e formatos; não basta reutilizar o bundle para considerar cada recurso validado.
- Instalador, assinatura e builds de outras plataformas. As medições Windows ficam em `BENCHMARK.md` e não demonstram equivalência de todos os recursos.

## Testes executados

- 12 testes de compatibilidade aprovados, incluindo importação de MCPACK gerado pelo backend recuperado, preservação UTF-16, backup, conflitos e exportação.
- 2 testes unitários de fontes aprovados: cabeçalhos inválidos e preferência pelas variantes regulares mais recentes.
- `cargo fmt --check` e `cargo clippy --all-targets -- -D warnings` aprovados.
- Teste real de UI nas builds debug e release: arquivo pela linha de comando, preview, fontes, Monaco, salvamento, backup, conflito externo, biblioteca e recuperação. Nenhum erro de página ou requisição com falha observado no fluxo testado.

O objetivo amplo de equivalência completa ainda não foi atingido. Nenhuma tela ou operação deve ser classificada como equivalente apenas por existir um handler Rust.

## Atualizações 0.7.15-beta.1

- Instalador vanilla independente do mutex de arquivos, com progresso real, cancelamento, falha terminal e repetição. A resposta de conclusão agora informa o ID necessário à ativação automática. Bibliotecas de downloads anteriores podem ser reutilizadas.
- Exclusão individual de biblioteca vanilla com confirmação, proteção da biblioteca ativa e preservação de fontes externas.
- Restauração de fábrica com confirmação e reinício, preservando arquivos pessoais, `.bak`, imports e cópia dos rascunhos.
- Histórico comprimido persistente no `.bak`, incluindo migração dos backups antigos e Ctrl+Z/Ctrl+Y após reiniciar.
- Arraste ingame por eixo, contenção e deslocamento dos filhos, sem editar o JSON.
- Descoberta limitada de packs relacionados por UUID/versão; testes de dependência reversa, ambiguidade e incompatibilidade.
- Addon KawEduh PC usado em cópias isoladas como cenário real de bindings e janelas. Correções de isolamento de toggle e seleção do alvo de arraste; evidências em `artifacts/rust-migration/kpc`.

Testes adicionais: 13 testes unitários desktop, 12 de compatibilidade, 3 regras JavaScript e 11 fluxos reais de regressão (HTTP 403, cancelar/repetir instalação, ativar biblioteca, histórico, três eixos de arraste e restauração/reinício). Os relatórios de execução indicam a build efetivamente testada. O benchmark anterior não deve ser atribuído automaticamente a esta versão.

## Atualizações 0.7.15-beta.2

- Varredura periódica executada fora do mutex de comandos, permitindo salvar e abrir ferramentas enquanto o disco é consultado.
- Indexação de textos sem redescobrir/reanalisar o manifesto de cada arquivo; JSON estrito usa parser rápido antes do fallback JSON5.
- Progresso vanilla com etapa, arquivo, origem, percentual, MiB recebidos, velocidade média e estimativa de tempo quando o tamanho é conhecido.
- Nomes curtos no cache de fontes e reutilização por dez minutos, evitando falhas em caminhos longos e consultas repetidas ao inventário do Windows.
- Preservação de espaços após quebras explícitas de linha; `text_wrapping: false` respeitado e separado no cache. Quatro testes específicos aprovados.
- Gesto de edição recalibrado após a seleção atualizar o Inspector; Escape, perda de captura e foco cancelam a prévia sem gravar. Teste real de movimento em zoom 1× e 2×, redimensionamento e cancelamento aprovado. Ctrl ignora as guias, conforme o comportamento original.
- Em perfil isolado com biblioteca vanilla completa, salvamento medido em cerca de 23 ms. A abertura inicial completa ainda variou entre aproximadamente 22 e 51 s durante os testes com outras tarefas ativas; não há evidência de que toda a lentidão de inicialização foi resolvida.
- Limpeza profunda dos artefatos antigos e temporários Git; fontes e histórico válido preservados. Relatório em `artifacts/rust-migration/storage-cleanup.json`.
- Atlas de 50 telas reais produzido no projeto audiovisual, com caminhos por área. A existência da captura não prova equivalência funcional integral.

A interface permanece HTML/JavaScript no WebView2. Restam os itens de equivalência listados acima; a build não é uma implementação GUI 100% nativa em Rust.
## Correção 0.7.15-beta.45 — espaçamento dos slots

A comparação reproduzível entre Beta19 e Beta44 encontrou a regressão: os controles de slot continuavam com 18×18, mas o renderer havia ampliado o fundo nativo `textures/ui/cell_image` de 10×10 para 18×18, eliminando os intervalos visuais. Removida a ampliação no layout principal e no worker de preparação; tamanhos explicitamente definidos continuam sendo respeitados.

Validação: 2 testes unitários de fundo nativo passaram. No executável empacotado Beta45, 5 telas (inventário, baú pequeno/grande, fornalha e bancada) foram medidas em 4 viewports cada. Para o inventário, os 27 slots mantêm hitbox 18×18 e fundo 10×10, com posições e retângulos idênticos ao baseline Beta19 nos quatro viewports. Capturas e geometria: `artifacts/rust-migration/inventory-2026-11-25-beta45-all-menus/`. Esta comparação é do preview do app; não foi feita captura nova dentro do Minecraft nesta validação.

## Correção 0.7.15-beta.46 — restauração do slot confirmado

O usuário confirmou a captura com fundos cobrindo toda a área de 18×18 como aparência correta. A hipótese anterior de que o fundo deveria ficar em 10×10 estava errada para o preview desejado e foi revertida; a captura Beta44 é a referência visual aprovada. A build Beta45 é intermediária e não deve ser usada. Beta46 restaura a expansão de `cell_image` no renderer principal e no worker; teste garante 18×18 para slots e preserva a dimensão intrínseca das células do livro de receitas. Validação concluída: teste unitário aprovado, build release compilada e empacotada, EXE Beta46 executado pelo harness de medição. Inventário, baú pequeno/grande, fornalha e bancada foram medidos em 20 casos (quatro viewports cada); o inventário mantém 27 células de hitbox 18×18 e artwork de slot 18×18. Captura: `artifacts/rust-migration/inventory-2026-11-25-beta46-restored/inventory-jogo-1920x1040-aproximado-canvas.png`. Esta validação é do preview empacotado; comparação com o Minecraft real não foi refeita neste lote.

## Correção 0.7.15-beta.47 — bindings de formulário e UI capturada

Na importação de `server_form.json`, valores em runtime de uma captura HUD/UI eram descartados mesmo quando o Content Log associava ambas as capturas ao mesmo pack, versão, arquivo e raiz. Agora o simulador combina esses bindings com runtime, textos e controles capturados pelo formulário; valores explícitos do formulário têm precedência e defaults vazios gerados não apagam dados runtime. Capturas de outra origem são ignoradas para não cruzar dados de telas diferentes. Regressão cobre correspondência exata, incompatibilidade de origem, defaults e precedência de título, envio e controles.

O seletor de UIs vanilla agora usa títulos reconhecíveis em português/inglês (inventário, baú, fornalha, fabricação, entre outros), tira o identificador interno `library-{UUID}` do caminho exibido e mantém o caminho JSON e a biblioteca de origem em texto secundário e tooltip.

## Salvamento direto de texturas — validado em build local

Implementado um fluxo separado de Salvar e Salvar como no editor distribuído: Ctrl+S grava PNG/TGA editável no arquivo original; Ctrl+Shift+S cria e passa a editar a cópia. O backend verifica hash da imagem e dos metadados, protege fontes somente leitura e usa substituição atômica; mantém alpha, dimensões e bytes de metadados não alterados. O preview recebe os pixels salvos sem reindexar o pack inteiro. Alterações feitas durante a gravação continuam pendentes. Dois testes Rust direcionados passaram (PNG/TGA e entradas protegidas/conflitantes/inválidas). Build release otimizada concluída. 26 testes unitários Rust passaram; 23 fluxos do EXE passaram sem erros de página/requisição. Rodapé do editor validado em 1024×768, 1280×720, 1366×768 e 1920×1080. Pacote local usa o sufixo texture-save; nenhuma publicação externa foi feita. O redesign completo continua pendente.
