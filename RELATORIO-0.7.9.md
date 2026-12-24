# Bedrock UI Studio 0.7.9 — desagrupamento estrutural

## Causa raiz

A operação da 0.7.8 retirava o filho da lista original, mas o substituía por um espaçador. Além disso, escolhia o primeiro painel depois de layouts automáticos consecutivos. Na bigorna, o painel de receitas parecia livre, porém ainda estava dentro dos Stack Panels das matrizes de safezone. No clique seguinte, a seleção automática encontrava um desses stacks e movia a composição inteira. O problema era a escolha do novo pai, não uma necessidade de tratar o símbolo “+” de forma especial.

## Alteração real do JSON

Desagrupar agora remove a entrada com `splice(index, 1)`, sem clone remanescente nem espaçador. Para Stack `A,B,C,D`, o resultado é exatamente `A,C,D`; o fluxo fecha o espaço. Para Grid, a lista também perde `B`, mas `grid_position` explícito dos irmãos permanece. Grids sequenciais compactam naturalmente pela nova ordem, sem fabricar posições explícitas. Essa distinção segue o último anexo do pedido.

O novo pai é o painel livre apropriado mais próximo que não deixa o elemento sob outro layout automático. Se o pai imediato já satisfaz essa condição, ele é usado. Se há outro Grid/Stack acima de painéis intermediários, a busca sobe além dele; não escolhe a raiz apenas por ser raiz. Na bigorna testada, o novo pai foi `variables_button_mappings_and_controls`, acima dos stacks de safezone. O Grid de receitas continua existindo com seus demais filhos.

O caminho necessário é materializado por override local, preservando a biblioteca compartilhada. O elemento é inserido no final da lista do novo pai. Sua posição global é convertida em offset local com anchors `top_left`; tamanho e propriedades/referências disponíveis são preservados. O layer é calculado como uma unidade acima da maior camada da subárvore do contêiner de origem, convertido para a camada relativa do novo pai. Não se altera o layer dos irmãos, nem se usa um número arbitrariamente enorme ou a maior camada de toda a tela.

## Seleção, identidades e persistência

Depois da transação, as referências da seleção anterior são limpas, a composição efetiva é atualizada e a nova instância é selecionada. Cliques e drag usam a nova cadeia de pais. Não há uma flag de independência somente visual: a hierarquia salva contém o novo pai. A mesma operação é utilizada pelo menu de duplo clique, pelo Inspector e pelo comando de desacoplar do menu de contexto; a função legada também delega à implementação comum.

O diagnóstico de controles expõe `instanceId`, `parentId`, `layoutOwnerId`, proprietário de layout, ancestrais e bounding boxes. No modo de inspeção, o Inspector acrescenta hit, seleção, alvo de drag e última operação estrutural. Fora da operação estrutural, o arraste continua sendo uma transformação temporária, com alteração do JSON ao soltar e sem diálogo normal.

Undo/Redo registra a alteração estrutural numa única transação: restaura/reaplica listas, ordem, propriedades e localização. Salvar/reabrir não depende da memória da sessão para manter o elemento independente.

## Testes

- `anvil-detach-ui.js`: aplicativo Electron real, abertura de `anvil_screen.json`, duplo clique no símbolo “+”, desagrupar, posição inalterada, ausência de Grid/Stack nos novos ancestrais, remoção de `plus` de `recipe_grid`, clique físico selecionando o símbolo, arraste movendo somente ele, demais controles imóveis, Undo/Redo e salvar/reabrir. Screenshot e dados do parentesco foram capturados.
- `detach-compaction.test.js`: imagens, labels, botões e edit boxes em Grid/Stack aninhados com painel intermediário; lista exatamente `A,C,D`, ausência de espaçadores, pai livre, posição preservada, layer acima da origem e abaixo de overlay não relacionado, Stack compactado, posições explícitas de Grid mantidas, Undo/Redo. Também cobre Grid sequencial.
- `flow-edit.test.js`: reparenting de controle herdado preserva a definição compartilhada; regressões de reorganização e reanexação continuam cobertas.
- `container-selection-ui.js`: regressão física do comportamento da 0.7.8, incluindo Grid/Stack genéricos, inspeção individual, cancelamento, elementos independentes, bigorna, cartografia, inventário e bancada 3×3.

[Captura real do “+” independente](test/critical/anvil-plus-independent-079.png) · [Parentesco e persistência registrados](test/critical/anvil-plus-independent-079.json).

## Arquivos e limites

Principais fontes: `src/flow-edit.js`, `src/dependency-tools.js`, `src/app.js`, `src/inspection.js`; testes acima e expectativas atualizadas de `overhaul.test.js`; versão/atalho/documentação em `package.json`, `index.html`, `INICIAR.cmd`, `README.md`.

Coleções/factories continuam impedidas de se converter silenciosamente em instâncias estáticas. Relações funcionais com irmãos, clipping herdado e expressões dependentes do pai podem exigir ajustes quando o controle passa para outro contexto. A posição e o tamanho preservados são os do viewport atual; não se promete a mesma adaptação automática após mudar a resolução. Recursos/texturas são reutilizados. A transação estrutural ainda pode recalcular o layout da composição afetada pelo motor existente; esta versão não implementa um reconciliador incremental universal de subárvores e não afirma que essa exigência de performance esteja integralmente atendida. Não há reconstrução completa por pixel do arraste.

Pacote: `release/Bedrock UI Studio 0.7.9.exe`, 116.654.415 bytes. SHA-256: `6B2DC240411EEA3B2DDBACF4697FA242CA26CF97C7014F772915A068D1644DA2`. O teste físico da bigorna também passou no aplicativo empacotado.

Resultado final: 133 testes de unidade passaram, além do teste físico do símbolo + no aplicativo empacotado e da regressão física de seleção de contêineres.
