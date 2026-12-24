# Editor de texturas — pesquisa funcional,26/10/2026

Referências primárias consultadas: [README oficial](https://github.com/LibreSprite/LibreSprite/blob/master/README.md), [nomes de comandos/seletores oficiais](https://github.com/LibreSprite/LibreSprite/blob/master/data/languages/en.json), fonte local fornecida em Documents/libresprite/LibreSprite-1.3/LibreSprite-1.3 e captura humana26/10. Não foram copiados código, skins, paletas nem binários. A escolha humana é recriar a experiência dentro do Studio, sem depender de compilar C++/WASM.

O LibreSprite documenta prévia de animação, onion skin, separação entre camadas e frames, desenho tiled e paletas. A lista oficial também identifica seletores RGB/RYB. Isso orienta o backlog; não demonstra que o Studio já reproduz todos esses recursos.

| Fluxo | Studio atual | Próxima expansão |
|---|---|---|
| Desenhar | Pincel, borracha, fill conectado, linha, retângulo/Shift preenchido, conta-gotas, zoom/grade/pan | Elipse/polígono, pixel-perfect, sombreado, simetria/tiled |
| Selecionar | Retângulo, arraste, máscara de pincel/fill, mover1px, clipboard interno, flip e giro90° com Undo | Seleção livre/mágica, união/subtração, transformações por handles |
| Cores | Paleta própria/extrair/GPL; quadrado/círculo/triângulo/esfera; RGB/HSV/hex/alpha | RYB, ramps editáveis, paleta indexada e perfis adicionais |
| Camadas | Criar/duplicar/excluir/ordenar/renomear, opacidade/visibilidade, projeto editável | Lock, blend modes, grupos e cels |
| Animação de sprite | Recursos flipbook/Aseprite já tratados no módulo de animação de UI | Autoria de frames/cels e onion skin neste editor |
| Nine-slice | Guias arrastáveis, metadados nativos, prévia com tamanhos/handles | Mais testes atlas/variantes e acessibilidade |
| Pack | Cópia PNG/sidecar aditiva, caminho/nome escolhido, aplicar explícito, Undo do JSON | Mais formatos e fluxo de substituição explícita segura |

Os quatro seletores novos são implementações próprias. A esfera oferece gradiente HSV sombreado, não simulação física de material. Não há uma lista finita de “todos os gradientes possíveis”; os espaços adicionais precisam de critérios/testes próprios. A configuração atual da captura humana é referência de organização; layout, ícones e comportamento do Studio continuam próprios.

Testado no Studio por GUI real e testes raster: seleção/mover/Undo/giro/limites, quatro gradientes repetidos na mesma coordenada, RGBA/HSV, paleta e preservação do JSON. Não foi feita uma suíte automatizada sobre o executável nativo do LibreSprite nesta etapa. Evidências em v08-r32-selection-color-ui.log e v08-r32-color-selection-unit.log. Frames/indexado/onion skin não devem ser anunciados como concluídos.
