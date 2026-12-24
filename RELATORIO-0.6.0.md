# Relatório 0.6.0

A distribuição portátil está em `release/Bedrock UI Studio 0.6.0.exe`.

## Implementado

- Modelos e skins: prévia 3D local por cubos, ossos e UV; jogador padrão, braços slim, cavalo padrão carregado da base vanilla local, importação de geometria Bedrock JSON e skin PNG. Controles de rotação, escala e pose de osso. Skins clássicas 64×32 também são aceitas. Não altera o JSON UI.
- Pocket Beacon: seleção inicial do painel completo em vez do fragmento de pagamentos; grades automáticas respeitam o tamanho dos slots e o máximo declarado. Os cinco itens de pagamento conhecidos usam as texturas correspondentes.
- Inventário de teste: itens e quantidades por coleção/slot, bloqueio, troca por arraste em modo próprio e cenários salvos. Catálogo utiliza recursos carregados. Blocos são identificados como imagens 2D.
- Receitas: importação de JSON shaped/shapeless com IDs diretos e resultado declarado. Receitas desconhecidas ou ingredientes por tag não produzem resultados inventados. A simulação não consome ingredientes nem executa ações do jogo.
- Comparar captura: PNG de referência, sobreposição/diferença, opacidade, escala e deslocamento manuais.
- Ferramentas agrupadas em “Ferramentas de prévia”. Composição e layers expõe instâncias e origem; a ordem acumulada é uma aproximação local.
- Espelhamento e rotação de imagem apenas na prévia. Autocomplete contextual automático no editor.
- Cenários de inventário/crafting restauram a visibilidade de teste. O campo global #visible avisa que pode ativar múltiplos painéis alternativos. Removido texto de exemplo que vazava para caixas de texto de outras telas.

## Uso

Abra uma tela e use **Ferramentas de prévia → Modelos e skins**, **Inventário de teste** ou **Comparar captura**. Para o cavalo padrão, configure a base vanilla local contendo os modelos e texturas oficiais. Importe um JSON para trocar o modelo e um PNG para trocar a skin.

Para editar precisamente o inventário, selecione componentes e instâncias individuais no Inspector. Use cenários para alternar estados; #visible global não representa uma abertura normal do inventário. As opções de simulação ficam separadas do documento salvo.

## Verificação

58 testes unitários passaram. Regressões de UI passaram para edição, undo/redo, posição, reordenação, labels, título do HUD e escalas de prévia. Testes dedicados verificam geometria, importação de skins/modelos, Pocket Beacon e inventário sem mutação do JSON. A receita oak_planks da base local foi lida e preservada.

## Limitações e trabalho restante

Esta versão é uma entrega progressiva do overhaul, não uma reprodução completa do motor. A prévia 3D não executa Molang, render controllers gerais, animações/equipamentos do jogo ou profundidade por pixel. Geometrias complexas podem ter sobreposição de faces. A comparação de captura exige alinhamento manual e não calcula uma nota de fidelidade.

Estados arbitrários de addons, renderers nativos, itens em blocos 3D, receitas por tags e mecânicas de bigorna/fornalha ainda exigem implementação. O layout da bigorna continua baseado no JSON carregado: diferenças com uma tela modificada no jogo não são corrigidas por pintura fixa. Compatibilidade universal com addons Pokémon/Torre não está garantida; os cenários existentes foram preservados. Navegação completa de dependências indiretas e recursos avançados de editor permanecem pendentes.
