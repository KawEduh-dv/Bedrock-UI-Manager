# Bedrock UI Studio 0.7.2 — hotfix de interação e fidelidade

Validação local em 20/10/2026. O aplicativo continua sendo Electron com frontend HTML/CSS/Canvas/CodeMirror; esta entrega é desktop. Uma edição de navegador exigiria adaptar acesso a arquivos, diálogos e empacotamento.

## Causas encontradas e correções

| Área | Causa observada | Mudança |
|---|---|---|
| In Game | Relógio de animação fazia parte da chave do layout e avançava/reiniciava mesmo sem mudança visual. Cada frame reconstituía a árvore. | Assinatura das propriedades efetivamente animadas; fim de animações finitas; cena reutilizada quando não muda. |
| Hover | Hover/pressed invalidavam a árvore inteira. | Variantes visuais instanciadas e reutilizadas; apenas a variante ativa é desenhada e recebe hit testing. Isso aumenta o número de nós instanciados, mas elimina reconstrução ao atravessar estados visuais. |
| Itens | Movimento e hover podiam recalcular receitas e layout sem necessidade. | Conteúdo dos renderers atualizado sem reconstruir layout; receitas verificadas quando muda o inventário/receitas; ícone arrastado em overlay separado. |
| Editor | A edição disparava renderização completa, Inspector, árvore, validação e decorações após 90 ms. Caret nativo ficava transparente por configuração de seleção do CodeMirror. | Texto e modelo são atualizados imediatamente; prévia separada e adiada durante digitação/composição; caret explícito nos dois temas. Último JSON válido é mantido durante sintaxe incompleta. |
| Autocomplete | Alt+Espaço conflitava com o menu do Windows; contexto de strings era inferido de um recorte arbitrário de texto. | Contexto via parser; sugestões automáticas, Ctrl+Espaço, comando visível e tratamento do evento Alt+Espaço no processo Electron quando o editor tem foco. Enter/Tab confirmam; Escape fecha. |
| Menu contextual | CSS posterior sobrescrevia overflow e cortava submenus. | Ordem de estilos corrigida, submenus posicionados dentro da janela, abertura por contextmenu. |
| Ctrl+arraste | Seleção era bloqueada por “Interagir”; componentes de imagem com hover não eram reconhecidos. | Captura exclusiva de ponteiro, suspensão do hover/clique/drag, seleção por contenção, componentes interativos reconhecidos. |
| Play-Cam | Raiz escolhida era o stack interno our_credits_content, calculado na largura do canvas. | server_form abre main_screen_content e suas heranças; enquadramento de componentes considera o pai real. No teste, creator_image ficou em 94 × 48 dentro do painel de 110 × 220. Nenhuma largura foi fixada especificamente na imagem. |
| Barrinhas | O contexto de prévia injetava progresso fictício de 50%. | Sem valor fictício padrão. Progresso requer dados válidos; durabilidade diferencia slot vazio, item comum, ferramenta intacta e danificada. Valores podem ser simulados no inventário de teste. |
| Modelos | Ângulos globais arbitrários, ajuste de corpo inteiro em todo viewport e sinal vertical invertido. | Frente north sem inclinação padrão; direção vertical corrigida; cabeça do jogador separada da raiz de outras entidades; enquadramento configurável e recorte. A projeção continua aproximada. |
| Texturas | Carga assíncrona podia terminar antes da decodificação ou duplicar pedidos. | Promise compartilhada até decode, verificação da fonte e preservação do cache. Modos contain/cover explícitos sem alterar o comportamento Minecraft global. |
| Tema claro | Cores fixas escuras e textos claros herdados. | Tokens claros para superfícies, campos, menus, código, seleção e scrollbars; o canvas do Minecraft não é recolorido. |

O sintoma absoluto de letras não aparecerem não se reproduziu integralmente no teste inicial. Portanto não atribuo esse sintoma a uma causa única comprovada. A versão final foi testada com digitação espaçada, letras, símbolos, acentos, arquivo real grande, sintaxe inválida temporária, foco, cursor e gravação; as reconstruções do editor durante a digitação foram removidas.

## Inventário e bancada

Use **Subinterfaces / contexto → Bancada · 3×3**. A composição vem de inventory_screen.json e ui_common.json, com o top_half_variant e os bindings reais; não há renderizador separado nem grade artificial.

O mesmo navegador abre inventário 2×2, bancada, livro de receitas, criativo e containers presentes nos recursos. Toggles encontrados na composição ficam disponíveis nesse navegador. **Inventário completo · categorias e crafting** permite editar dados de cada categoria; **Itens e receitas simuladas** permite escolher itens, quantidades, durabilidade, importar receitas ou adicionar JSON de receita de teste.

A biblioteca usa receitas locais do behavior_pack quando disponíveis. Receitas shaped e shapeless com ingredientes identificáveis são verificadas; receitas por tags e regras especiais que exigem dados ausentes não são inferidas. O livro pode receber até 60 resultados reais como dados iniciais de teste; isso não equivale ao catálogo completo e à classificação oficial do jogo. Categorias personalizadas continuam editáveis.

Arraste itens para mover; Shift+arraste divide uma pilha. Retirar o resultado consome ingredientes. Receitas, itens e estados ficam na simulação, sem alterar o resource pack. O resultado é recalculado quando os ingredientes mudam, não em cada movimento do mouse.

## Transformações e exportação

O Inspector tem Transformações: proporção, contain/cover, escala X/Y, bloqueio de proporção, pivô, flips e rotações. Seleção múltipla/grupos aplica a aparência às imagens selecionadas; não espelha texto nem inverte automaticamente a ordem de um stack.

Transformações temporárias vivem no estado do editor. **Aplicar à textura e ao JSON** gera uma PNG nova no pack escolhido e altera a referência e geometria do controle. A textura original é preservada. Não são inventadas propriedades flip/rotation incompatíveis. UV é materializado na textura derivada. Nine-slice em rotações de 90 graus mantém bordas e base ajustadas. A aplicação fixa dimensões calculadas em pixels, conforme avisado no Inspector.

Uma transformação que modifica dimensões de um filho direto de stack/grid exige desacoplar primeiro, para não reorganizar silenciosamente os irmãos. Exportação é por imagem; não há um compositor de grupos que rasterize textos/bindings. Arquivos derivados já criados podem permanecer sem referência após Undo; não são apagados automaticamente.

## Medições reais

Benchmark test/critical-bench.js, inventário no In Game, janela visível, mesma máquina. Antes: executável 0.7.1 anterior ao hotfix. Depois: fonte otimizada. JSONs em test/critical/baseline-visible.json e optimized-visible.json.

| Medida na janela de aproximadamente 1,8 s | Antes | Depois |
|---|---:|---:|
| Intervalo mediano entre callbacks de apresentação | 267 ms | 16,7 ms |
| P95 do intervalo | 283,7 ms | 16,8 ms |
| Reconstruções de layout | 8 | 1 |
| Pinturas da cena | 8 | 1 |
| Nós instanciados | 683 | 836 |
| Snapshot de heap do Chromium | 254 MB | 212 MB |

Isso mede a disponibilidade do navegador durante o repouso após entrada, não garante 60 FPS em animações/cenários arbitrários. Uma invalidação residual de recurso ocorreu na janela medida. Os estados alternativos ficam em memória para permitir hover sem reconstrução. O benchmark final do executável empacotado confirmou mediana de 16,7 ms, P95 de 16,8 ms, uma reconstrução e uma pintura na janela de teste; snapshot de heap de 188 MB (test/critical/packaged-final.json). O snapshot de heap não é prova de ausência de vazamentos. A construção inicial e mudanças gerais de bindings ainda podem exigir layout completo; não foi implementado um motor incremental universal ou worker.

## Testes

**Resultado final:** 73 testes unitários passaram; dez fluxos de regressão na aplicação e sete fluxos no executável empacotado passaram. A verificação empacotada incluiu navegação 3×3 → 2×2 → livro de receitas e todas as categorias do inventário.

A suíte unitária inclui geometria, proporções, inverse hit testing, stacks, grids, bindings, recursos, receitas, durabilidade e seleção. A regressão executa o aplicativo real com perfis temporários próprios; não fecha janelas do usuário.

- Editor: inventory_screen.json real, caracteres/acentos, foco, caret, última prévia válida, salvar e conferir o arquivo em disco; sugestões automáticas e manuais.
- Interação: Ctrl+arraste a 50%, 100%, 150% e 200%, com scroll e Interagir; hover de imagem composta sem layout adicional; JSON preservado.
- Bancada: nove entradas, saída, inventário/hotbar, hover dos nove slots, receita válida/inválida, Shift para dividir, drag-and-drop, consumo dos ingredientes, In Game.
- Texturas: flip/rotação em PNG derivada, dimensões do controle, campos JSON compatíveis, salvar e conferir disco, imagem original intacta.
- Add-ons: Play-Cam, Pokémon/pack.name, Torre/spire_of_echoes, action_form_studio, ben10_omnitrix e dialogue_studio. Descoberta e diagnósticos em test/critical/addons.json. Sem scripts desses add-ons sendo executados.
- Regressões: Beacon/Pocket, modelos/skins, Inspector, submenus, seleção, cores de código, contextos de uso e categorias do inventário.

Capturas reais são produzidas pelos testes em test/critical/ e test/addon-compat/. Não são mockups. Não houve validação do recurso exportado dentro de um mundo do Minecraft. A descrição/referência visual do Play-Cam orientou o teste, mas não há comparação pixel a pixel com uma captura correspondente do jogo. Teclado ABNT2 físico/IME do usuário não foi testado em hardware.

## Limites

O editor não executa Script API, Molang completo, render controllers nem o motor Bedrock. Hover e estados são interpretados quando declarados nos controles/bindings suportados; eventos cujo comportamento só existe em scripts exigem cenário configurado. Não é possível prometer que todo hover de qualquer add-on reproduz o jogo.

Projeção, luz e escala de entidades permanecem aproximações configuráveis. O modo de enquadramento permite escolher modelo inteiro ou recorte pela largura; isso não deve ser anunciado como câmera interna idêntica à do Minecraft. Não foi realizado teste prolongado de horas, nem equivalência visual integral de todos os add-ons instalados.

Os requisitos anteriores de materialização completa de dependências, grafo universal, reinserção automática em stacks, timeline total e execução do motor continuam fora desta entrega; este hotfix não declara concluída toda a reforma 0.7.

## Arquivos principais

- src/app.js: atualização do editor, invalidação de cena, estados, contexto, integração das ferramentas e métricas.
- src/animations.js, src/layout.js, src/interaction.js: animações, composição, variantes e interação.
- src/selection.js, src/geometry.js, src/preview-state.js: seleção, componentes e hit testing.
- src/context.js, src/native-preview.js, src/inventory.js, src/inventory-tools.js: progresso válido, itens, receitas e durabilidade.
- src/model.js, src/usage-frame.js: raiz e tamanho de uso.
- src/resources.js, src/renderer.js, src/image-fit.js, src/texture-tools.js: imagens, carga, transformações e recurso derivado.
- src/entity-model.js, src/entity-studio.js: modelos e enquadramento.
- src/completion.js, src/professional.css, src/inspection.js, src/element-tools.js: editor, tema e inspeção.
- main.cjs, preload.cjs: atalhos nativos, biblioteca de receitas e gravação de PNG derivada.
- package.json, pnpm-lock.yaml, index.html, INICIAR.cmd, README.md: versão e dependências.
- test/critical*.js, test/editor-critical-ui.js, test/texture-persistence-ui.js, test/addon-discovery-ui.js e regressões existentes: verificações reproduzíveis.
