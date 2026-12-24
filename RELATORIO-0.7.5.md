# Bedrock UI Studio 0.7.5 — edição visual e abertura preparada

## Correções entregues

- **Grid e stack:** mover um descendente pela prévia ou pelas coordenadas calculadas usa o contêiner de fluxo mais próximo. O campo `offset` do Inspector informa esse alvo e grava nele. `grid_position` é oferecido na célula diretamente subordinada à grid; descendentes recebem navegação até o proprietário. Alterar a posição do contêiner mantém as coordenadas relativas dos filhos. Offsets escritos manualmente no JSON continuam sendo interpretados; não são apagados para esconder layouts quebrados.
- **Presets como filhos:** um elemento selecionado recebe o novo elemento como filho. Sem seleção, a raiz recebe a inserção. A camada local é calculada para superar a maior camada resolvida da cena. A prévia seleciona o elemento inserido. Em controles herdados, `insert_back` evita substituir a lista inteira de filhos. Undo/Redo abrange a inserção inteira.
- **HUD fora da HUD:** os presets nativos de vida/armadura não carregam para a nova instância as condições de visibilidade exclusivas da HUD. A definição vanilla original permanece intacta. Isso evita que a armadura adicionada a outra tela dependa de `#is_armor_visible`. A projeção dos renderers continua uma implementação local; não foi validada no Minecraft nesta entrega.
- **Label:** clicar no texto permite selecionar o label, em vez de sempre promover a seleção ao botão pai. O início do Inspector mostra texto exibido e editor rápido. Texto estático pode ser gravado no JSON; texto dependente de binding oferece simulação e restauração, preservando a referência dinâmica.
- **JSON → prévia:** posicionar o cursor num controle do JSON seleciona sua instância correspondente na cena/Inspector sem modificar o documento. A ação explícita do menu de contexto permanece disponível. Instâncias repetidas ainda podem exigir a escolha pelo menu; não há como distinguir todos os itens de uma coleção apenas pela definição compartilhada.
- **Ctrl + hover no código:** referências resolvidas ganham sublinhado, destaque e indicação da origem. Ctrl+clique continua abrindo a definição. Texturas resolvidas mostram o caminho disponível.
- **Hover de slots:** o destaque verde também funciona na prévia normal, com o arraste desativado. A identificação segue a composição e o recorte do slot.
- **Cenários:** “Cenários desta UI” usa a árvore resolvida da composição aberta. Arquivos de fornalha/inventário carregados como dependências não geram atalhos irrelevantes numa UI arbitrária. Adaptadores nativos só aparecem quando os bindings correspondentes são encontrados. Exemplos conhecidos de payloads de packs ficam separados em Ferramentas de prévia → Exemplos de payload (packs).

## Seletor visual de texturas

Selecione uma imagem e use **Escolher textura…**. Há miniaturas progressivas, pesquisa, filtros por fonte/pasta/formato, visualização ampliada, dimensões, origem, caminho, metadados, transparência, zoom e grade de pixels. A grade é exibida quando a ampliação permite distinguir pixels. Favoritos e recentes ficam nos dados locais do editor.

O catálogo mostra os recursos efetivos da pilha carregada. Recursos de menor prioridade com o mesmo caminho continuam sujeitos à prioridade do projeto. Não há cópia automática de recursos externos para o pack.

O cache de miniaturas é limitado a 240 entradas e compara a identidade do arquivo indexado para invalidar versões substituídas. Apenas 72 resultados são montados inicialmente; o carregamento usa observação de visibilidade. Imagens completas continuam sob o cache limitado do motor de recursos.

Cancelar não altera o documento. A troca padrão afeta a imagem selecionada e preserva UV, tamanho, offsets e outras propriedades. Para um filho herdado, é criada uma sobrescrita local em vez de alterar silenciosamente o template compartilhado. Uma caixa explícita permite substituir as ocorrências identificadas no documento de origem. Instâncias geradas de collections/factories podem exigir editar o template ou seus dados e não recebem uma sobrescrita estrutural inventada.

O caminho manual aceita referências ausentes, preserva o valor e informa a indisponibilidade. Há copiar caminho, restaurar a referência inicial e sugestões. Selecionar a imagem não redefine automaticamente a região UV. Seleção gráfica de novas regiões UV e um editor completo de spritesheets não foram acrescentados nesta rodada.

## Abertura do arquivo no editor

O problema não se limitava ao In Game: abrir um JSON desenhava uma primeira cena enquanto as imagens ainda estavam chegando. A chegada de imagens podia invalidar o layout e produzir novas pinturas durante a edição.

O explorador, Abrir JSON e alternância de abas agora possuem uma etapa de preparação: resolvem a composição, aguardam fontes e preparam texturas em lotes de oito. O canvas só é liberado ao terminar. Se as dimensões naturais mudarem o layout, uma nova resolução ocorre antes da primeira pintura visível. Animações ficam pausadas durante essa preparação e são retomadas depois.

No teste pelo explorador: aproximadamente **1.095 ms**, dois layouts, 26 texturas preparadas, **zero pinturas intermediárias** e zero imagens ainda carregando ao liberar a cena. É uma medição desta máquina, não uma garantia de tempo para todos os packs. O JSON permaneceu igual ao alternar abas.

Isso prepara a primeira composição e seus recursos, não todas as combinações possíveis de cenários. A resolução do layout/bindings ainda ocorre na thread da interface; portanto, grandes montagens podem bloquear durante parte da preparação. Não foi entregue um renderizador completo em worker nem eliminado o custo frio dos estados. O comparativo histórico de categorias está em RELATORIO-0.7.4.md.

## Investigação do arquivo enviado

Em `OreUI_API_RP/ui/inventory_screen.json`, o preset `elemento@hud.heart_renderer` estava dentro de `hold_icon → image`, uma imagem branca 32×32. Isso explica o quadrado e o vínculo da vida com o controle auxiliar. A escolha do pai agora é explícita pela seleção: selecionar uma imagem ainda significa inserir como filho dela, conforme solicitado. Para inserir no painel da bancada, selecione esse painel primeiro. A camada superior não remove recortes nem deslocamentos impostos pelo pai.

O arquivo enviado e os diretórios de referência não foram sobrescritos. A correção do editor não reposiciona automaticamente elementos já exportados por versões antigas.

## Testes e uso

Suite de modelo: **99 testes aprovados**, incluindo herança, inserção sem perda de irmãos, camada superior, Undo/Redo, propriedade local herdada e detecção de cenários limitada à composição.

Testes do aplicativo executados nesta rodada: edição visual de grid, preservação da posição relativa dos nove slots da bancada real, labels estáticos/dinâmicos, seleção pelo código, Ctrl-hover, seletor/cancelamento/caminho ausente, preservação de UV/offset, inserção como filho e armadura acima da cena; abertura preparada pelo explorador e abas; navegação/atalhos e NPC; Play-Cam e crafting 2×2/3×3; Pokémon/Pokédex e Torre.

Arquivos principais: `src/app.js`, `geometry.js`, `insertion.js`, `local-property.js`, `label-editor.js`, `reference-hover.js`, `texture-browser.js/.css`, `scenario-detection.js`, `inventory-tools.js`, `vanilla-elements.js`. Novas verificações em `test/visual-editing.test.js`, `visual-editing-ui.js` e `open-preparation-ui.js`.

Inicie pelo portátil `release/Bedrock UI Studio 0.7.5.exe` ou pelo INICIAR.cmd. Para desenvolver: `pnpm build` e `pnpm start`. Os recursos vanilla precisam estar disponíveis na biblioteca/configuração local. Limitações anteriores de UI+, câmera nativa, scripts, materiais e animações completas continuam aplicáveis. Esta rodada entrega as prioridades funcionais do anexo; não conclui todas as ideias nele contidas.

## Executável validado

O ASAR incorporado ao portátil passou no teste completo de edição visual (inclusive filho da seleção, Undo/Redo e movimento da grid 3×3 real), no teste de abertura pelo explorador/abas e no de autocomplete/menu de contexto/nine-slice. No pacote, a abertura medida levou 1.036,7 ms, com dois layouts, 26 texturas preparadas, zero pinturas intermediárias e zero imagens em carregamento ao liberar a cena.

Arquivo: `release/Bedrock UI Studio 0.7.5.exe`, 116.634.122 bytes.
SHA256: `B8FE16D896D35E32E646EC51257026669215D16196BA3C7A3B5D7C9B93E1BD50`.

Capturas reais locais: `test/critical/texture-browser.png` e `test/critical/crafting-added-armor.png`. Métrica de abertura: `test/critical/open-preparation-075.json`. O teste de hover usa eventos controlados de ponteiro; não é uma avaliação física do mouse no Minecraft.
