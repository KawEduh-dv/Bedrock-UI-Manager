# Render, modos e artefatos da Torre

## Exportar PNG/GIF

Use o ícone de imagem ao lado de Salvar. Escolha formato, largura, duração e FPS. PNG preserva cores/alpha; GIF escolhe uma paleta adaptativa por quadro e preserva cores exatas quando cabem na paleta. GIF tem no máximo256cores por quadro e transparência binária: não representa todos os níveis de alpha nem cores ilimitadas.

Agora é possível escolher até4096px em cada dimensão,60FPS e60s/3600quadros. São limites máximos de configuração, não garantia de que qualquer combinação cabe: o encoder também limita32MiB de saída e2bilhões de pixels processados. Reduza resolução, duração ouFPS se o orçamento for excedido. A cena é rasterizada na resolução escolhida e cada quadro é enviado separadamente ao worker. Cancelar descarta a operação e libera o worker.

O formato mede atrasos em centésimos de segundo.60FPS alterna atrasos de10/20ms para conservar duração total; reprodutores podem limitar a reprodução. Não se trata de vídeo com cores ilimitadas. Gradientes/fotos ainda podem apresentar quantização e não há dithering nesta etapa. Dependência gifenc1.0.3MIT; licença incluída em dist/licenses/gifenc-MIT.txt.

## Artefatos da Torre

1. Abra o pack spire_of_echoes, não apenas um JSON isolado, para carregar imagens e definições.
2. Vá a Ferramentas → Ferramentas de prévia → Exemplos de payload (packs).
3. Escolha Torre · artefatos equipados (dados de exemplo).
4. Os cinco slots usam códigos de quatro dígitos descobertos em echo_artifact_icons.json. No pack verificado,0001–0005 resolvem textures/artifact_codes/0001…0005.
5. Em Simular#/$, o payload #hud_title_text_string continua editável. O exemplo altera só simulação. O JSON e o BP originais não são reescritos, e scripts não são executados.

O exemplo anterior enviava0000 em todos os slots. Esse valor representa vazio, não um artefato equipado. Os ícones são os próprios PNGs da Torre; não foram substituídos por ícones de Pokémon. PreviewVisual eInGame do Studio foram testados; isto não comprova toda a HUD nem fidelidade nativaMinecraft.

## Atalhos e modos

Design/Animação são escolhas explícitas;Design vem ativo. Para voltar sem fechar a UI, escolhaDesign. Ctrl+B recolhe/restaura laterais e funciona no Monaco. Duplo clique comum seleciona texto;Ctrl+Shift+duplo clique seleciona o controle no preview.

InGame é um toggleON/OFF. SegureAlt com o ponteiro no preview para simular temporariamente; soltar ou perder foco restaura o modo anterior e o tempo de edição. Gestos de snap/Alt na timeline não devem ser capturados. O simulador de bindings continua na lateral, sem botão duplicado na barra compacta.

Canvas infinito (UI e pixels), inventário compacto lateral, janela destacada de código e revisão integral dos formulários/cavalo/animações nativas continuam pendentes. Não interpretar esses atalhos como a conclusão do workspace0.8.
