# Bedrock UI Studio 0.7.8 — seleção e movimento de contêineres

Esta versão substitui a regra de arraste da 0.7.7 conforme o novo pedido. Clique simples num descendente de Grid/Stack seleciona o layout automático mais próximo; o movimento começa com esse contêiner, sem mover primeiro o filho e sem diálogo ao soltar. Selecionar um Grid que também pertence a Stack não sobe novamente para o Stack. A Hierarquia e o menu de ancestrais continuam permitindo inspeção explícita de cada nível.

## Causa e correção

O fluxo anterior selecionava o filho e guardava um contexto de layout no estado de drag. A escolha de mover o pai era opcional e podia ocorrer depois do início do gesto. O mouse up tinha duas rotas de confirmação, uma para filhos automáticos e outra para materialização de herança. Isso produzia comportamento diferente para o mesmo gesto e indicadores de destino adicionais. A seleção anterior também tinha prioridade nas alças antes de verificar se o controle atingido tinha parentesco real com ela.

Agora o mouse down resolve o hit atual, verifica a relação de parentesco para as alças, percorre somente a cadeia `parent` desse hit e escolhe o contêiner mais próximo. `previewClick` mantém controle atingido e controle selecionado distintos; o drag recebe somente o alvo efetivo. Uma imagem, label ou background independente não reutiliza o contexto do Grid anterior. O Inspector informa elemento clicado/contêiner selecionado e oferece inspeção do filho. A Hierarquia destaca o caminho de origem local; para heranças externas, uma linha de instância identifica a seleção efetiva.

O controle escolhido acompanha o cursor por transformação temporária. A subárvore é obtida pelos links `kids`, sem procurar ancestrais de todos os controles. Seus filhos mantêm os offsets e a ordem. Não há parsing, carregamento de texturas, layout/bindings completos ou reconstrução do Inspector por movimento. Ao soltar, aplica-se uma transação de propriedades/override local com Undo/Redo. Cancelar o gesto com Escape continua descartando a transformação.

Foram retirados o modo “Mover stack pai”, a lógica de mover/reordenar primeiro o filho, as caixas laranja/verde de destino automático e os diálogos normais de mouse up. O renderer deixou de desenhar duas vezes a seleção no modo normal. As conversões centralizadas de coordenadas da 0.7.7 foram preservadas. Hover de slot identifica o slot; contorno principal e alças identificam o contêiner. Bounding boxes detalhadas permanecem nos modos de inspeção/debug explícitos.

## Duplo clique e desagrupamento

Duplo clique resolve novamente o elemento atingido e abre um único menu:

- Selecionar este elemento individualmente.
- Desagrupar este elemento.
- Selecionar contêiner inteiro.
- Cancelar.

A inspeção individual não remove o filho do layout. O próximo clique simples no preview volta à seleção automática do contêiner. Seleções explícitas na Hierarquia continuam individuais.

Desagrupar usa a operação existente de retirada do fluxo: materializa somente a cadeia local necessária, preserva referências/variáveis disponíveis, posiciona o controle no painel livre e deixa um espaçador na célula/ordem original para não deslocar os irmãos. A alteração é uma transação com Undo/Redo. Instâncias geradas por coleção/factory têm a opção desabilitada: convertê-las silenciosamente em controles estáticos perderia identidade e comportamento. O Inspector permite investigar a coleção/template. Cancelar o menu não altera o documento.

## Testes reais

Automação Playwright abriu o aplicativo Electron e operou o mouse físico na janela. A suíte `container-selection-ui.js` cobre Grid e Stack de um namespace de teste sem nomes de vanilla/addon, seleção do pai, movimento ao vivo de todos os filhos, fonte intacta durante o gesto, zero novos layouts enquanto o mouse está pressionado, ausência de diálogo ao soltar, Undo/Redo, duplo clique, cancelamento, inspeção individual, retorno ao pai no próximo clique, desagrupamento preservando posição e salvar/reabrir arquivos temporários. Também clica e arrasta imagem independente e verifica seleção de label/background após mover layout.

As composições reais de bigorna, cartografia, inventário e bancada 3×3 foram abertas e tiveram proprietário/arraste verificados. A regressão de navegação abriu a Start Screen e o cenário NPC, verificou atalhos e preservação do JSON. A suíte universal preservou dez combinações de zoom/modo e oito tipos de arraste livre. A regressão separada de resize continua verificando filho percentual ao vivo e fonte intacta durante o gesto. O teste de unidade acrescentado cobre contêineres aninhados e ausência de contaminação entre ancestrais não relacionados.

As antigas entradas `flow-edit-ui.js` e `anvil-movement-ui.js` encaminham à nova suíte porque suas expectativas de mover filho primeiro/confirmar depois foram explicitamente substituídas. Resize foi preservado separadamente em `live-resize-ui.js`. Não se declara uma validação visual de todo addon possível nem de todas as condições do jogo.

Capturas reais locais:

- [Grid durante o arraste](test/critical/grid-drag-078.png)
- [Stack durante o arraste](test/critical/stack_panel-drag-078.png)
- [Menu do filho](test/critical/grid-child-menu-078.png)
- [Bigorna](test/critical/anvil_screen-container-078.png)
- [Cartografia](test/critical/cartography_screen-container-078.png)
- [Inventário](test/critical/inventory-container-078.png)
- [Bancada 3×3](test/critical/crafting-table-container-078.png)

## Benchmark

O roteiro `container-transform-benchmark.js` compara a função da revisão 0.7.7 `8cc5a5c` com a atual no mesmo processo: 12.002 nós, subárvore afetada de 901 nós, cinco aquecimentos e 80 medições por versão.

| Transformação geométrica | 0.7.7 | 0.7.8 |
|---|---:|---:|
| Mediana | 4,41 ms | 3,89 ms |
| p95 | 8,78 ms | 7,50 ms |

O teste físico de 20 passos registrou zero reconstruções de layout nos dois tipos de layout. A duração total do gesto automatizado, aproximadamente 0,53 s, inclui cadência e comunicação do Playwright e não representa latência de processamento por movimento. O microbenchmark não mede FPS do Minecraft nem abertura, aquecimento ou todos os percursos do aplicativo. São medições de uma execução, sem intervalo estatístico de confiança. [Dados do benchmark](test/critical/container-transform-078.json).

## Limitações e arquivos

Preservação funcional no desagrupamento depende das referências e bindings suportados; relações entre irmãos e conteúdo do motor do jogo podem exigir ajuste explícito. Expressões complexas de tamanho podem ajustar o resultado ao layout canônico após a confirmação. Modos debug podem exibir mais bounding boxes por escolha do usuário. A seleção automática não substitui a interação de gameplay: no modo Interagir/In Game, clicar em botões/slots continua usando a simulação.

Arquivos principais: `src/app.js`, `src/flow-edit.js`, `src/drag.js`, `src/renderer.js`; versão em `package.json`, `index.html`, `INICIAR.cmd`, `README.md`; testes de seleção, benchmark e regressões mencionadas. As fontes e o renderizador existentes foram mantidos.

Validação final: 123 testes de unidade passaram. A suíte física de seleção/desagrupamento/salvar-reabrir e a de resize também passaram usando o aplicativo empacotado em release/win-unpacked. Portátil: release/Bedrock UI Studio 0.7.8.exe. SHA-256: 7DE91C96E471468F9DDEF533B126079185A8D852D3F8857B5B2CFFD0E3878594.
