# Bedrock UI Studio 0.7.10 — correção P0 da seleção global

## Estado protegido

Base: `dcce54a` (0.7.9). Antes de editar, o estado foi inspecionado e preservado na branch local `recovery/selection-p0-079`. Havia somente o arquivo não rastreado preexistente `test/beacon-photo.js`, que não foi alterado nem incluído no commit. Não houve reset, clean, descarte de arquivos ou reescrita do motor. [Registro inicial](test/critical/selection-p0-initial.txt).

## Causa comprovada

Na aplicação 0.7.9, cliques físicos no título, ícone, campo de texto e background da bigorna selecionaram `inner_matrix`, do tipo `stack_panel`, com bounding box de **480 × 270** unidades simuladas. O clique no slot selecionou corretamente `recipe_grid`, de 134,46 × 16,56. O contorno gigante representava um controle real escolhido indevidamente; não era um deslocamento do desenho ou zoom aplicado duas vezes.

A regressão veio de `previewLayoutTarget → flowContext`, que procurava qualquer ancestral Grid/Stack. `movementOwner` e o diagnóstico do Inspector repetiam essa política. Assim, os Stacks da safezone capturavam controles comuns, embora não fossem seus pais posicionadores diretos. [Alvos registrados antes da correção](test/critical/selection-before-0710.json).

## Regra final

`resolvePreviewSelectionTarget` centraliza os IDs de hit, seleção, drag e proprietário de layout, o motivo da escolha e as referências efetivas. Um filho diretamente posicionado por Grid/Stack seleciona e move esse pai. Um controle em painel livre seleciona a si próprio, mesmo que existam Stacks de tela mais acima. Não existe busca pelo Grid/Stack “mais próximo”. Seleções explícitas pela Hierarquia continuam explícitas.

Os componentes de slot/input existentes são preservados. O único tratamento de célula adicional é estrutural: um único conteúdo visual dentro de um painel com `grid_position` explícito, diretamente filho de Grid, pertence àquela célula. A seleção usa o Grid pai **da célula**, sem atravessar painéis comuns ou matrizes de tela. Isso mantém o duplo clique no “+” e a seleção de slots, sem regras por nome de controle ou addon.

Preview, alvo de movimento do Inspector, menu de duplo clique e comando de desacoplar consultam o mesmo resolvedor. Um controle independente não abre o menu de desagrupamento apenas por ter algum Stack distante. O diagnóstico passa a mostrar o proprietário direto e o motivo de seleção. O contorno não foi escondido: agora desenha o controle correto.

O desagrupamento estrutural da 0.7.9 foi preservado: remoção real da lista, Stack sem espaçador, posições explícitas de Grid mantidas, override local, novo pai livre e persistência. As operações estruturais mantêm sua rotina própria de reparenting; ela não é a política de clique do preview.

## Validação executada

- **143 testes de unidade passaram.** Novos casos verificam label, image, button, panel, input_panel, edit_box e custom dentro de painel livre sob Stack distante; filhos diretos de Grid/Stack; ausência de estado preso; célula composta e layout aninhado.
- `anvil-selection-p0-ui.js` abriu o Electron real e clicou em `slot → título → ícone → input → background → slot`, em Visual/Dividido e zoom 100%, 127%, 150% e 200%, usando scroll para trazer o alvo à área visível. Verificou drag individual, Undo, ausência de diálogo indevido e seleção após desagrupar, salvar e reabrir.
- `anvil-detach-ui.js` passou: duplo clique no “+”, desagrupar, clique/drag individual, demais controles imóveis, Undo/Redo e salvar/reabrir.
- `container-selection-ui.js` passou: Grid/Stack genéricos e composições reais de bigorna, cartografia, inventário e bancada 3×3; zero layouts novos durante os arrastes testados.
- `universal-drag-ui.js` passou: oito tipos de controles, dez combinações de zoom/modo, texto real independente e persistência.
- Build de produção passou. A geração ainda informa o aviso conhecido de tamanho do bundle, sem erro de compilação.

Uma execução inicial do novo roteiro falhou em background com zoom 200% porque o ponto estava fora do viewport visível. O roteiro foi corrigido para rolar até o alvo e reexecutado; não foi feita uma mudança no renderer para contornar essa falha de automação. O teste antigo que esperava promoção através de painel livre também foi ajustado à nova regra. Não há falhas pendentes nas suítes listadas. Não se afirma que todos os addons possíveis tenham sido testados.

## Capturas reais

- [Título individual](test/critical/selection-after-title_label-0710.png)
- [Imagem individual](test/critical/selection-after-anvil_icon-0710.png)
- [Input individual](test/critical/selection-after-text_edit_control-0710.png)
- [Grid por clique no slot](test/critical/selection-after-material_item_slot-0710.png)
- [Background individual](test/critical/selection-after-background-0710.png)
- [Símbolo independente após desagrupar](test/critical/anvil-plus-independent-079.png)
- [Alvos após a correção](test/critical/selection-after-0710.json)

## Escopo e reversão

Fontes alteradas: `src/geometry.js`, `src/flow-edit.js`, `src/app.js`, `src/inspection.js`. As demais alterações são versão/atalho, testes e este relatório. Parser, carregamento de recursos, texturas e lógica estrutural de desagrupamento não foram reescritos.

Para voltar ao comportamento anterior sem alterar fontes, o portátil 0.7.9 foi mantido. Para reverter o código, preserve primeiro quaisquer novas edições locais e use `git revert` no commit da 0.7.10, criando um commit de reversão; não use reset destrutivo. A branch de recuperação aponta ao estado anterior. Essa reversão também reintroduz a regressão conhecida de seleção global da 0.7.9.

Controles transparentes continuam acessíveis por Hierarquia/inspeção estrutural, sem cobrir os cliques em conteúdo pintado. Componentes nativos e layouts gerados continuam sujeitos às limitações já documentadas. A correção é de resolução de alvo e não promete um novo motor incremental de layout.

Portátil: `release/Bedrock UI Studio 0.7.10.exe`. SHA-256: `B0B87F568F20CBE992DA985BC744572D0A15AF1CB7057E7FB760C4364B23F44A`.

Validação final do pacote: o roteiro P0 com seleção após desagrupar/salvar/reabrir e a regressão física do + passaram no aplicativo empacotado.
