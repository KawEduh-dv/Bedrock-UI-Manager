# Crafting Preview Studio — beta.13

Abra **Ferramentas → Crafting Preview Studio**. Importe MCADDON, MCPACK, ZIP, pasta com manifests ou fontes do projeto. Recursos vanilla configurados fornecem imagens e traduções, sem misturar automaticamente suas receitas às do addon. Scripts dos packs nunca são executados.

## Organização

Explorer de receitas à esquerda, preview central e Inspector à direita, com rolagens independentes. Painéis redimensionáveis pelo separador/teclado e recolhíveis em Exibir. Pesquisa por nome, ID, ingredientes, resultados e tags; filtros de estação, namespace, origem, tipo e idioma. Lista paginada de 60 receitas, com ícones reais carregados conforme entram na área visível.

O preview importado é **somente leitura**: slots não podem ser arrastados, redimensionados ou reposicionados, inclusive por presets antigos. Botão central do mouse movimenta a visualização; Ctrl + roda altera zoom. Cores, transparência, labels e escala pertencem à apresentação/exportação e não modificam o addon.

A estação depende do tipo e das tags da receita. Só aparecem opções compatíveis declaradas nela. Uma receita com apenas `crafting_table` não oferece fornalha ou inventário 2×2. A grade preserva espaços e posições; receitas com três linhas continuam 3×3.

O idioma das traduções fica visível acima da lista, com nome legível e código LANG. A escolha persiste no perfil. Pastas BP/RP são associadas por UUID/dependência de manifest e restauradas ao reabrir; arquivos compactados idênticos reutilizam a extração persistida. Remover fonte não apaga o addon.

## Visualização

- Composição clássica recortada em 176×83: somente crafting, sem inventário do jogador/hotbar.
- Fundo e slots nine-slice, fontes e setas dos recursos locais. Coordenadas de bancada, fornalha, cortador de pedras e suporte de poções rastreadas nos JSONs vanilla. Ferraria adaptada para incluir molde, equipamento e material.
- Cubos, slabs, escadas, cercas com dois postes, muros e geometrias de cubos com UV por face/box, hierarquia de bones e transformações estáticas. Renderização 3D em 256×256, exportação padrão 4× e nearest-neighbor.
- Itens 2D resolvidos pelo atlas declarado. Aliases de ferramentas/balde de lava só apontam para caminhos existentes no atlas carregado.
- Tags de itens e blocos separadas. Referência vanilla Preview 1.26.70.21, atribuída à Bedrock Wiki; pode diferir da versão instalada. Declarações dos itens importados prevalecem. Namespaces personalizados são aceitos.
- Combustíveis: itens importados com `minecraft:fuel`, famílias vanilla de combustíveis reconhecidas e logs identificados como combustíveis. A lista não certifica todos os combustíveis de todas as versões. É um conjunto visual; não grava uma tag no addon.
- Rotas de poções derivadas das receitas carregadas, com até 16 etapas/24 rotas e proteção contra ciclos. Etapas ausentes não são inventadas. Entrada e saída são mostradas juntas como comparação adaptada.

No menu Receita, **Reproduzir variações** mostra as alternativas. O Inspector/Exportação permite variar tags, combustíveis e sequência de poções, com duração por quadro.

Em Exibir, **Nomes ao passar o mouse** habilita tooltips no estilo Minecraft. **Sempre mostrar nomes** acrescenta uma legenda abaixo da composição, inclusive nos arquivos exportados, sem cobrir os slots.

## Exportação

**Uma imagem de cada receita** gera um PNG por receita. **Exportar tudo · PNG + GIF** produz um GIF por receita com variações e PNG para receitas estáticas. Ambos respeitam os filtros da lista. **Exportar GIF animado** força GIF independentemente do formato de imagem anterior. Planos grandes são divididos em partes numeradas para preservar resolução e alternativas.

Um menu Exportar reúne imagem atual, animação, receitas filtradas e spritesheet. PNG, WebP, GIF/APNG e escalas 1×, 2×, 3×, 4×, 6× e 8×. Presets de aparência/alternativas são persistidos e podem ser importados/exportados.

**O arquivo final é preparado e exibido antes de salvar**, inclusive GIF/APNG realmente codificados. Voltar sem salvar não escreve arquivos. GIF usa 256 cores e transparência binária; APNG preserva RGBA. Lotes incluem índice com dimensões/hashes. Arquivos existentes não são sobrescritos silenciosamente.

## Gerador de receitas

**Gerador de receitas**, diretamente no cabeçalho, abre um ambiente separado de autoria. Use itens vanilla configurados ou dos addons importados. Pesquise, selecione um campo e clique no item, ou arraste do catálogo para a grade. Tags podem ser digitadas como `#namespace:tag`.

Tipos: shaped, shapeless/cortador de pedras, furnace/alto-forno/defumador/fogueira, brewing mix/container e smithing transform. O Rust valida o JSON; a prévia e o código gerado aparecem antes de exportar um **novo arquivo JSON**. Shaped remove somente bordas vazias, preservando espaços internos. O addon importado permanece intacto.

## Home

Thumbnails PNG/WebP/JPEG verificadas pelo formato real. Reabrir recentes preserva captura/metadados; cache válido é recuperado. Ícones vêm do `pack_icon.png` do projeto correto, com nomes localizados por LANG. Capturas reais das ferramentas são empacotadas. Falhas/arquivos ausentes têm diagnóstico acessível, sem imagens de outros projetos.

## Limites reais

Preview **adaptado**, sem certificação pixel-perfect para todos os itens/estações. Iluminação 3D aproximada; não executa Molang, render controllers, animações de modelos, permutações dependentes do mundo ou `poly_mesh`. Tintas dinâmicas de poções, alguns aliases legados e parte de `minecraft:item_visual`/transformações de inventário ainda exigem implementação. Smithing trim informa resultado dinâmico, sem inventar ícone.

Pendentes: resolução personalizada, importação por soltar arquivos do Explorer, atualização incremental de arquivos alterados, validação visual completa contra o jogo, catálogo completo por versão de combustíveis e rotas vanilla de poções não fornecidas pelos packs. Otimização geral do app vem depois da estabilização dessas correções. O pedido integral e o port completo não estão declarados concluídos.

## Recursos e validação

Importação: 40 mil entradas, dois níveis aninhados, 32 MiB/entrada e 512 MiB descompactados. Travessia, links e duplicatas conflitantes são rejeitados. Metadados: 2 MiB/arquivo e 96 MiB/importação. Texturas: 16 MiB/16 megapixels; ícones 256×256/cache de 32 MiB; modelos até 256 bones/512 cubos. Exportação até 500 receitas/lote, 100/spritesheet e 1024 etapas no plano, divididas em arquivos de até 90 quadros e 32 megapixels por arquivo, com limites de pixels/memória.

Testes cobrem parser/importação, modelos/UV, GIF/APNG reais, estações, autoria, combustíveis, rotas de poções e Home. O teste do executável cobre quatro tamanhos de janela, menus/painéis, slots imóveis, JSON original intacto, exportações/prévia antes de salvar, presets após reiniciar, gerador e imagens empacotadas. Relatórios: artifacts/crafting e artifacts/rust-migration. Isso não equivale à certificação visual de todas as telas.

Fontes: Microsoft Learn de [receitas](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/recipereference/examples/recipedefinitionlist), [combustível](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_fuel), [brewing](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/recipereference/examples/recipedefinitions/recipe_brewing_mix), biblioteca vanilla local e [Bedrock Wiki](https://wiki.bedrock.dev/items/vanilla-item-tags). Nenhum resource pack vanilla é incluído na distribuição; a Home contém capturas do app com projetos de teste.
