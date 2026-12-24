# Bedrock UI Studio 0.7.0 — entrega e validação

## Correções verificadas

### Pokédex

O componente `main_pokedex.pokedex_panel_main` declara 100% de largura e altura, mas é utilizado pelo pack em um painel de 300×210 com recuo horizontal de 16 px. Abrir o fragmento como uma tela de 480×270 ou 960×540 mudava suas posições relativas. O editor agora mede um uso concreto no pack e apresenta o fragmento com os 284×210 correspondentes, sem alterar seu JSON. A legenda da prévia informa o tamanho e o namespace do contexto.

Também foi removida a centralização indevida dos filhos de stack panels: `use_child_anchors` controla o uso das âncoras dos filhos. O fluxo normal começa no início do contêiner. Isso separou título, botões, treinador e ícones na Pokédex, inclusive dentro de `server_form`. Não foram inseridos offsets específicos no arquivo do addon. **Ver no contexto** continua permitindo abrir a composição completa, com sua moldura externa.

A medição procura o primeiro uso com ancestral de tamanho numérico. Componentes usados em vários tamanhos ou definidos apenas por expressões podem precisar de escolha manual de contexto. Isso é enquadramento da prévia, não uma nova propriedade do Minecraft.

### Inventário, categorias e crafting

- Corrigida aplicação de `#maximum_grid_items` e resolução das dimensões herdadas dos templates. Grades automáticas preservam o tamanho dos slots em vez de esticar cada célula.
- Corrigido o tamanho `default` de painéis. A grade 3×3, a seta e a saída deixaram de se sobrepor.
- Estados de prévia para construção, equipamento, itens, natureza e busca; modos sobrevivência, livro de receitas e criativo.
- Troca efetiva das categorias no modo In Game, campo de busca e composições distintas de crafting 2×2/3×3.
- **Ferramentas de prévia → Inventário completo · categorias e crafting** permite configurar os dados de teste de cada categoria, buscar itens e acessar todos os controles pelo navegador de elementos/Inspector.
- **Inventário de teste** edita itens, quantidades, bloqueios e slots de coleções reais, incluindo armadura, mão secundária, hotbar e crafting quando presentes no layout escolhido.
- Receita JSON de tábuas de carvalho importada e executada na simulação: um tronco gerou quatro tábuas. Arquivos de referência preservados.

Os itens atribuídos às categorias são dados explícitos de teste. O catálogo completo e a classificação interna do Minecraft não são executados pelo aplicativo. Renderers de itens usam imagens dos recursos carregados; blocos continuam como imagens 2D.

### Bindings, HUD e seleção

Bindings com `source_control_name` agora avaliam expressões no escopo do controle indicado. Referências entre irmãos respeitam seu escopo, inclusive quando o elemento dependente começa oculto. As dependências são acompanhadas até estabilizarem; valores ausentes não são gravados como strings vazias. Símbolos não resolvidos não são impressos como texto de label.

O perfil nativo deixa título/subtítulo vazios até receber dados. No HUD da Torre, o próprio addon exige prefixo `an:` para seu overlay. Substituir o payload por uma frase comum desativa esse overlay conforme o JSON, mas preserva geometria e visibilidade do HUD vanilla. Para trocar apenas uma legenda, use simulação por elemento em vez de substituir o payload global.

Selecionar um elemento abre/localiza sua definição no editor e destaca as linhas. Múltiplos elementos do mesmo documento também recebem destaque. O simulador prioriza e marca bindings/variáveis relacionados, incluindo aliases. O Inspector identifica o elemento e seu arquivo. As edições continuam usando a origem rastreada, com indicação quando pertencem a um arquivo compartilhado.

## Ferramentas e interface

- Ctrl+arraste seleciona por contenção completa. Interseção, estruturas e descendentes continuam configuráveis em opções recolhidas.
- Menu contextual por categorias, submenus posicionados dentro da janela, teclado e Escape.
- Gerenciar dependência: preservar expressão, resolver como literal ou ajustar dois eixos numéricos explícitos com variáveis escalares. Vetores inteiros armazenados em uma única variável não são convertidos em uma sintaxe inventada: o ajuste parcial é bloqueado nesse caso.
- Variáveis locais: criação/edição, busca de referências, renomeação conservadora e remoção bloqueada quando referenciada. Renomeações com declarações em múltiplos escopos são recusadas.
- Desacoplar um filho real de stack para seu painel ancestral, preservando espaço dos irmãos e permitindo Undo. Transformações são apresentadas antes de aplicar.
- Sobrescrita local de filhos herdados com qualificação das referências simples no namespace original. Definições compartilhadas permanecem intactas; dependências externas continuam existindo.
- Editor de Cenários Dinâmicos: adicionar, duplicar, remover, ordenar, limpar e gerar até 500 entradas por seed; dados por entrada, título/descrição, importar/exportar JSON de cenário e simular grid/stack selecionado sem persistir controles no documento.
- Adaptadores progressivos de ActionForm, ModalForm, formulários com dois botões e coleções/HUD. O resultado depende dos templates carregados e não executa Script API.
- Tema de código com propriedades, strings, números, booleanos, variáveis, bindings e referências distinguíveis; autocomplete automático e preservação de JSONC.
- Ações de seleção/visualização recolhidas e scrollbars da aplicação estilizadas. Os pixels das scrollbars simuladas do Minecraft não receberam esse CSS.
- Malhas 3D em cache por geometria/pose. O jogador usa o pivô da cabeça para acompanhar o cursor somente quando `#look_at_cursor` está configurado; outras entidades usam rotação do modelo. Clipping continua aplicado à região do renderer.

## Desempenho medido

Scripts: `test/performance-bench.js` e `test/overhaul-ui.js`. Perfil de CPU local em `test/performance/*.cpuprofile`. Os principais custos observados foram construção da árvore, cálculo de dimensões, escopos, avaliação de expressões e resolução de herança.

| Caso de layout completo, mediana de 6 amostras | Antes (ms) | Depois (ms) |
|---|---:|---:|
| Stack com 100 filhos | 8,23 | 4,17 |
| Stack com 400 filhos | 26,82 | 13,64 |
| Beacon, 605 controles | 127,05 | 149,52 |
| HUD, 145 controles | 32,81 | 42,10 |
| Bigorna | 140,36 | 335,23 |

A bigorna passou de 552 para 554 controles e agora resolve dependências entre controles em dois passes. Portanto, esse caso **ficou mais caro** e não representa uma otimização concluída do caminho frio. Beacon/HUD também tiveram regressão no layout completo nessa medição. Os números não foram omitidos.

No executável, a comparação controlada do inventário com 966 controles mediu aproximadamente 807 ms por reconstrução forçada contra 5,1 ms por redesenho com layout reutilizado; 12 reutilizações, zero reconstruções nessa sequência. Esse ganho se aplica a estados equivalentes, seleção e alterações sem dependências visuais. Uma alteração que afeta geometria/estado ainda pode exigir reconstrução completa. As medições brutas ficam em `test/overhaul/results.json`; pequenas variações entre execuções são esperadas.

Foram adicionados cache limitado de tokens/linhas de texto/poses/tints, parsing de recursos por objetos descartáveis, reutilização do índice quando documentos não mudam, invalidação por símbolos usados, coalescência de carregamento de imagens e debounce de 90 ms da prévia durante digitação. O renderer continua desenhando os controles; não reduz a fidelidade para melhorar o resultado do benchmark.

Texturas não visíveis podem ser descartadas acima de 512 entradas ou 128 MiB decodificados. Recursos visíveis ficam fixados, podendo exceder esse orçamento para evitar desaparecimentos. O painel opcional mostra trabalho de layout/render/bindings, controles, caches e memória quando disponível. Tempo de CPU do desenho não é apresentado como FPS de apresentação. Não foi concluído um ensaio prolongado de vazamento de memória.

## Validação

**69 testes unitários passaram.** Testes unitários e de integração cobrem JSONC/Undo, bindings, fontes de herança, namespace de sobrescritas locais, eixos de dependências, desacoplamento, cenários determinísticos, grades automáticas e tamanho de uso da Pokédex.

As verificações de UI executam Electron real com perfis temporários próprios. A validação do pacote usa `release/win-unpacked/Bedrock UI Studio.exe`, o aplicativo que é empacotado no portátil, e inclui:

- Quinze combinações de modo/categoria do inventário; abas por clique, busca, crafting 2×2/3×3 e receita importada.
- Seleção/realce, Ctrl por contenção, submenus, dependência parcial e Undo.
- Jogador/cavalo, skin PNG e geometria JSON; Pocket Beacon e inventário sem mutação do JSON.
- Pastas reais Pokémon/Torre; `main_pokedex` isolado e dentro de `server_form`, em Visual e In Game.
- Dev Console, título do HUD, edição de label, escalas e durabilidade de slots vazios.
- Cor efetiva das propriedades no editor, autocomplete automático e abertura de documento inicialmente incompleto sem erro de renderização.

Capturas reais: `test/overhaul/inventory.png`, `test/addon-compat/main-pokedex.png`, `test/addon-compat/pokemon.png`. São saídas do canvas do aplicativo; não são mockups nem capturas do Minecraft. Não existe uma captura in-game correspondente da Pokédex para afirmar equivalência pixel a pixel.

## Limitações restantes

A versão 0.7.0 é uma entrega funcional de parte do overhaul; **não conclui todas as fases dos dois documentos**. Permanecem pendentes materialização completa de dependências, reinserção genérica em layout automático, grafo interativo de variáveis, atualização incremental de subárvores em todos os casos, workers/cancelamento de indexação, virtualização completa com navegação, resultados/validação integral de ModalForms, timelines de cenários e testes prolongados de memória.

Não executa o motor do Minecraft, Molang, render controllers gerais, animações/equipamentos arbitrários ou mecânicas completas de crafting. Receitas por tags e regras desconhecidas continuam sem resultado inventado. Há limites de instâncias e tipos nativos ainda não implementados. Compatibilidade universal com addons não foi demonstrada. O Inspector/editor permite editar o JSON completo; isso não significa que todos os comportamentos do jogo estejam simulados.

## Arquivos principais alterados

Interpretação: `src/layout.js`, `reactive.js`, `usage-frame.js`, `model.js`, `context.js`. Edição e UX: `app.js`, `selection.js`, `simulation.js`, `element-tools.js`, `dependency-tools.js`, `professional.css`, `source-colors.js`. Cenários/inventário: `dynamic-scenarios.js`, `inventory-workbench.js`, `input-preview.js`, `interaction.js`. Recursos e caches: `resources.js`, `expression.js`, `text.js`, `renderer.js`, `entity-model.js`, `entity-studio.js`. Versão, documentação e testes foram atualizados junto desses módulos.

## Correções 0.7.1

Submenus deixaram de ser recortados por uma regra antiga de overflow. A abertura usa o evento contextmenu nativo. Autocomplete aceita Alt+Espaço e Ctrl+Espaço, com detecção de strings pelo parser em documentos grandes. Ver no contexto na main_pokedex abre a composição server_form com moldura e dados de exemplo do pack; o arquivo isolado continua editável. Inicialização mostra a fonte em indexação e mantém fontes carregadas disponíveis caso outra falhe.
