# Bedrock UI Studio 0.7.7

Esta atualização reúne os dois anexos de preparação/cache e a correção de movimentação da bigorna. O preview continua sendo uma simulação do editor, sem executar o motor Minecraft.

## Carregamento e causas dos atrasos

O carregador já indexava os JSONs das fontes importadas. O atraso não era somente uma busca de arquivos ao clicar: havia resolução/layout síncronos, primeira construção dos estados condicionais, criação da árvore sintática do arquivo de origem no primeiro acesso e construção repetida do catálogo de controles ocultos pelo Inspector. O cache de oito variantes também era invalidado por alterações globais de recursos, mesmo quando uma imagem nova não afetava determinada composição.

Foi mantido o carregador `Resources`, o resolvedor `Registry` e o mesmo `layout`. Não há segundo renderizador ou cópia editável paralela do projeto. O worker calcula resultados intermediários; as definições e os arquivos continuam pertencendo ao carregador/documentos do editor.

## Preparação em etapas

1. Abertura do documento e reaproveitamento da análise disponível para aquela versão exata de conteúdo.
2. Construção de um índice transitivo de definições, referências, arquivos de origem, símbolos, texturas, animações, ciclos, candidatos e referências pendentes.
3. Layout essencial num Web Worker, com OffscreenCanvas e as fontes do aplicativo para medição de texto. As identidades das fontes são reconectadas aos objetos originais no retorno.
4. Decodificação dos recursos necessários ao primeiro quadro. O diálogo essencial termina aqui; o usuário pode editar.
5. Aquecimento em segundo plano de estados independentes detectados no JSON, contextos suportados de inventário/categorias e estado inicial da simulação In Game. Tarefas obsoletas são canceladas ao editar, trocar documento ou iniciar uma transformação.

As estruturas sintáticas das dependências são preparadas no worker e reutilizadas ao abrir uma definição no Inspector/JSON. Documentos que compartilham a mesma análise não são registrados duas vezes no Registry. Editar cria uma nova versão sem modificar os dados compartilhados; Undo pode reutilizar a versão inicial preparada.

O aquecimento não dispara eventos de gameplay nem modifica os dados simulados ativos. Não há produto cartesiano: são considerados no máximo 24 candidatos por rodada. O cache pode impedir a retenção de todos eles; os diagnósticos distinguem estados prontos, parciais, inválidos, cancelados, descartados e limitados pelo orçamento. Valores arbitrários ou dependências internas do jogo continuam exigindo dados de simulação.

## Cache e invalidação

- Recursos analisados: identidade do objeto e comparação exata do conteúdo; cache adicional por caminho limitado a 2048 entradas/32 MiB de texto. O WeakMap acompanha os recursos ainda pertencentes às fontes abertas, evitando reanálise em cada reconstrução do índice.
- Árvores sintáticas: associadas à versão da definição por WeakMap.
- Grafo e descoberta de cenários: até 12 entradas por documento; a validade considera as definições efetivas e a ordem dos candidatos do Registry.
- Cenas: até 16 entradas/12000 nós, com descarte. Uma composição individual maior pode ultrapassar o orçamento para continuar sendo exibida. Contagem de nós é uma aproximação, não um limite exato de RAM em MiB.
- Texturas: permanecem no cache existente, com orçamento de 128 MiB/512 imagens e proteção dos recursos visíveis. Decodificar uma imagem não invalida indiscriminadamente todas as variantes; as dimensões relevantes participam da assinatura da cena.
- Inspector: o catálogo com controles ocultos tem cache próprio dentro do mesmo orçamento.
- Bindings: o cache de estados utiliza as dependências da cena. Alterar um argumento relevante invalida os resultados que dependem dele; fontes não alteradas continuam analisadas e indexadas.

O monitor observa diretórios dos arquivos conhecidos e verifica SHA-256 dos arquivos de interesse, com debounce. A filtragem direta pelo nome recebido do Windows perdia notificações no teste; o hash dos arquivos observados determina quais realmente mudaram. Conteúdo aceito atualiza o carregador e os consumidores. Um documento com alterações locais não é substituído. A versão usada como base de salvamento só é aceita após conferir novamente o conteúdo no disco.

Referências ausentes e arquivos removidos aparecem nos diagnósticos; erros não são apresentados como referências resolvidas. A prioridade de fontes continua sendo a do Registry, sem escolher arquivos por semelhança de nome. Candidatos múltiplos podem ser inspecionados.

## Bigorna e edição durante transformações

Foram reproduzidos problemas distintos: o label interno de um campo podia receber a seleção em vez do input; a prévia temporária copiava coordenadas sem reconstruir corretamente vínculos pai/filhos e recortes; e Undo no canvas podia ser direcionado ao arquivo de uma definição selecionada, em vez do documento visual que havia sido movido. Nem todos os labels/martelo deixaram de responder em todas as reproduções, portanto não se atribui todo relato a uma única causa.

O campo seleciona seu input por padrão; Alt+clique continua permitindo chegar aos filhos. A seleção é reconciliada com os caminhos atuais depois de materializar uma cadeia herdada, incluindo a qualificação de namespaces. O hit testing volta a usar os nós e a geometria atuais. Undo/Redo no editor JSON atua no arquivo editado; no canvas atua no documento visual.

Durante movimento/redimensionamento:

1. O documento original permanece intacto enquanto o mouse está pressionado.
2. A prévia geométrica acompanha imediatamente o mouse. Vínculos e recortes da subárvore são atualizados, usando a mesma interseção do layout normal.
3. Durante o gesto não há layout completo no worker nem parsing do documento. A geometria temporária projeta deslocamento, anchors, dimensões percentuais e clipping. Filhos de layout automático acompanham o mouse como uma prévia, com destino destacado; a ordem real é resolvida após soltar. Expressões complexas podem ajustar a geometria quando a alteração é confirmada e o layout canônico é calculado.
4. Uma alteração simples é aplicada ao soltar, sem aviso desnecessário.
5. Se o movimento exige materializar controles herdados, a confirmação aparece depois de soltar. Mostra origem/destino, quantidade de controles e patches para revisão. Cancelar restaura a aparência e não deixa alterações no JSON. Escape cancela uma transformação ainda em curso.

O martelo/título da bigorna não foram artificialmente ligados à `recipe_grid`: descendentes acompanham seu contêiner; elementos independentes permanecem no lugar. As ações **Editar definição original** e **Editar instância local** distinguem a definição compartilhada de uma alteração local permitida pelo JSON UI.

## Medições

Os dados comparáveis estão em [antes](test/critical/preparation-before-077.json) e [depois](test/critical/preparation-after-077.json). São executáveis empacotados 0.7.6/0.7.7, mesmo computador e roteiro, perfis temporários novos, na ordem chat → bigorna → inventário. O teste desativa background throttling nas duas versões para evitar que o uso simultâneo do computador introduza pausas artificiais de 1000 ms. Isso é uma configuração do ensaio, não uma alteração global do aplicativo.

| Medida | 0.7.6 | 0.7.7 |
|---|---:|---:|
| chat_screen · Abertura essencial | 527.9 ms | 1132.1 ms |
| chat_screen · Seleção | 151.7 ms | 157.5 ms |
| chat_screen · Total incluindo aquecimento | 535.7 ms | 3177.0 ms |
| chat_screen · maior intervalo RAF | 166.8 ms | 100.2 ms |
| anvil_screen · Abertura essencial | 750.7 ms | 1149.6 ms |
| anvil_screen · Seleção | 35.8 ms | 53.6 ms |
| anvil_screen · Total incluindo aquecimento | 752.8 ms | 7301.3 ms |
| anvil_screen · maior intervalo RAF | 400.4 ms | 100.2 ms |
| inventory_screen · Abertura essencial | 1071.4 ms | 1721.2 ms |
| inventory_screen · Seleção | 44.7 ms | 44.5 ms |
| inventory_screen · Total incluindo aquecimento | 1074.0 ms | 13865.9 ms |
| inventory_screen · maior intervalo RAF | 2369.1 ms | 250.4 ms |
| Primeira bancada | 3308.7 ms | 1025.7 ms |
| Bancada repetida | 2205.7 ms | 431.5 ms |

Aberturas essenciais ficaram mais lentas nesta execução. A seleção não melhorou de maneira uniforme (chat e bigorna aumentaram). A melhora mais expressiva está nos intervalos de bloqueio e na troca de contexto: a maior pausa do inventário caiu aproximadamente 89%, a primeira bancada 69% e a repetida 80%. O aquecimento de inventário levou 13,9 s no total, em segundo plano depois de liberar o quadro essencial; esse custo não é ocultado na comparação. Ambos os roteiros usaram backgroundThrottling=false, mesma máquina e perfil temporário; antes usa o executável extraído exato da 0.7.6, depois o pacote Electron 0.7.7. Os dois ajustes finais de edição de textura e projeção de descendentes não alteram os caminhos medidos nesse roteiro.

`essentialMs` mede do clique até liberar a preparação essencial, incluindo o caminho de abertura do editor. `totalMs` inclui o aquecimento adicional da 0.7.7; durante essa parte a edição já está disponível. Na 0.7.6 não havia esse aquecimento. As texturas compartilhadas por interfaces anteriores podem estar carregadas quando a próxima abre.

RAF mede intervalos de oportunidade de execução no renderer Electron, não FPS do Minecraft. O roteiro novo tem mais trabalho antecipado e duração maior; não são comparações de uma sessão de jogo completa. Uma execução por versão não determina um intervalo estatístico de confiança. Abertura essencial, seleção, ativação de contexto e intervalos entre quadros devem ser analisados separadamente: preparar mais pode aumentar a espera inicial, mesmo reduzindo travamentos e o custo da primeira interação posterior. Não se declara que todos os atrasos desapareceram.

## Diagnóstico e uso

Abra **Ferramentas de prévia → Preparação / dependências** para inspecionar arquivos/definições, referências resolvidas ou ausentes, candidatos, ciclos, estados e conflitos externos. A árvore permite navegar para a origem sem procurar manualmente o arquivo. **Desempenho / profiling** mostra também fases, tarefas pendentes, contadores de análise/cache, texturas decodificadas e heap disponível. O indicador da barra mostra o andamento sem mudar de tamanho durante um arraste.

Para verificar o comportamento ao vivo, selecione um contêiner e arraste; use as alças para redimensionar. Em herança que exige materialização local, revise/confirme somente após soltar. Controles que são filhos de grid/stack mantêm as opções de reorganização/desanexação introduzidas na versão anterior.

## Testes e arquivos

Os testes de unidade cobrem referências transitivas, reutilização, ciclos, ausências, candidatos, cancelamento, orçamento, geometria temporária, reutilização de dados/AST, Undo e reanálise por versão. As integrações cobrem alteração externa real, preservação de rascunhos, abertura preparada, seleção e navegação, comparação entre layout do worker e canônico, e a regressão física da bigorna com confirmar/cancelar/revisar/Undo/Redo e redimensionamento percentual ao vivo.

Evidências: [preparação transitiva](test/critical/preparation-077.json), [abertura](test/critical/open-preparation-077.json), [recuperação de cenários](test/critical/scenario-recovery-077.json) e [captura do redimensionamento](test/critical/live-resize-077.png). Capturas são arquivos locais; os testes e métricas textuais ficam versionados.

Arquivos principais: `src/preparation.js`, `src/preparation-client.js`, `src/preparation-worker.js`, `src/app.js`, `src/resources.js`, `src/model.js`, `src/drag.js`, `src/geometry.js`, `src/layout.js`, `src/text.js`, `main.cjs`, `preload.cjs`; testes `preparation*` e `anvil-movement-ui.js`, além das regressões existentes. Não foram adicionadas dependências npm.

## Limitações

O índice não é um compilador universal do motor Minecraft. Referências calculadas a partir de valores externos, condições não suportadas, serviços online e estados arbitrários não podem ser enumerados. O worker amplia o conjunto de definições quando encontra uma referência que existe no Registry principal, mas não estava no subconjunto inicial.

O monitor cobre arquivos conhecidos de fontes já importadas. A criação de um novo arquivo fora desse catálogo ainda pode exigir reabrir/importar a fonte. Alterações em arquivos inválidos/removidos são diagnosticadas; não existe uma fusão automática de conflitos com rascunhos.

As fontes e layouts conhecidos são preparados antecipadamente, mas ainda não existe atualização geométrica por propriedade para todos os casos. Uma edição estrutural ou um binding que afete composição pode reconstruir o layout da composição afetada; não se afirma que somente um único nó será recalculado. Importar um pack ainda indexa seus JSONs relevantes pelo carregador existente. Animações utilizam o sistema suportado e suas estruturas/referências; não são antecipados todos os quadros. Nem todas as miniaturas de todos os recursos são geradas antes de usar o navegador.

Os limites de cache, testes de cancelamento e snapshots não equivalem a um ensaio de vazamento durante várias horas. Transferir cenas/ASTs entre worker e renderer também tem custo. O fallback sem worker continua disponível e pode voltar a apresentar custo síncrono; os diagnósticos indicam essa condição.

## Coordenadas, manipulação universal e texto real

`src/coordinates.js` centraliza a conversão client ↔ resolução simulada usando o retângulo DOM real. O código anterior dividia somente pelo zoom configurado e pressupunha que ele coincidia exatamente com a dimensão CSS; escala CSS e arredondamento do backing store podiam quebrar essa equivalência. Scroll já está incorporado no retângulo DOM, portanto não é somado novamente. DPR participa apenas do desenho, pelo tamanho efetivo do backing store. Renderer, indicadores de seleção/arraste e hover de inventário usam essa transformação. Isso corrige a inconsistência encontrada; não prova que toda captura anterior tinha uma única causa.

O teste universal cobre dez combinações Visual/Dividido × 50/100/127/150/200%, conversão com scroll e oito arrastes físicos: label, image, button, panel, input_panel, edit_box, stack_panel e grid. Painéis transparentes selecionados podem ser arrastados pelo corpo mesmo quando não pintam pixels. O documento permanece idêntico enquanto o botão está pressionado.

O Inspector aplica propriedades na instância local por padrão. **Texto real** grava `text` no JSON efetivo; **Valor de teste** fica num grupo separado e modifica apenas o cenário. Substituir chave de tradução ou binding exige escolha explícita. A edição rápida permite substituir a chave por literal; editar o arquivo `.lang` continua sendo uma operação de arquivo separada. Bindings de texto são retirados somente na instância confirmada. O teste grava KawEduh numa instância herdada, preserva a definição e a segunda instância, exporta e reabre o arquivo real.

As ações **Mostrar cadeia de resolução**, **Mostrar todas as instâncias desta definição** e **Mostrar quem utiliza este controle** expõem ancestralidade efetiva, arquivos, variáveis de plataforma, textura resolvida/provedor, dimensões, UV, nine-slice e referências nos documentos carregados. A lista de instâncias se refere à composição atual; a busca de usos encontra referências literais, não expressões arbitrárias. Não remove duplicações automaticamente.

A tela completa vanilla é `ui/start_screen.json`, namespace `start`; a biblioteca do logo é `ui/ui_art_assets_common.json`, namespace `common_art`, com `title_image` usando `textures/ui/title`. O arquivo descrito no novo anexo como start_screen, com namespace common_art, é uma biblioteca de arte; só o nome do arquivo não demonstra que ele seja a tela completa. Não havia um novo arquivo JSON separado nesse último envio, portanto a inspeção usa os recursos reais carregados. A variante ativa e o provedor devem ser consultados no contexto do pack selecionado. A regressão existente confirma seis botões na composição suportada e logo 264 × 49,764, preservando a proporção. Conta/rede, serviços e mundo 3D não são emulados integralmente. Sem o estado anterior exato do documento não é possível atribuir os KawEduh duplicados das capturas a uma edição específica; as novas ações permitem rastreá-los sem apagar controles.

## Validação final e pacote

- 122 testes de unidade passaram, incluindo 206 samples reais analisados e round-trip sem erros sintáticos.
- Testes físicos: edição universal, texto literal/binding/tradução com escolha explícita, salvar/reabrir/exportar, bigorna, resize proporcional, Grid/Stack e Undo/Redo.
- 12 alternâncias de cenário passaram, incluindo falha injetada, rollback, digitação JSON e cancelamento por troca de arquivo.
- Hover In Game: 282 slots em inventário, baú, fornalha, bigorna, encantamento e rebolo; zero reconstruções de layout por hover e fonte inalterada.
- Paridade worker/principal: chat 108, bigorna 611 e inventário 841 nós, com geometria, clipping, visibilidade, texto e textura iguais.
- Preparação transitiva/external watch preservou alterações não salvas e detectou mudanças reais em arquivos. Abertura essencial pelo explorador: zero pinturas intermediárias.
- Build de produção passou. O Vite informa bundle principal de aproximadamente 766 kB; a divisão adicional de módulos continua uma oportunidade de melhoria.

Portátil: `release/Bedrock UI Studio 0.7.7.exe`, 116.656.586 bytes. SHA-256: `4E48CEA7B126885A2099BE006B3D3453A21020A4448124ED72B0C02D48EAB1EF`. O pacote foi extraído para validar sua aplicação embarcada, além dos testes na árvore de desenvolvimento.

Capturas reais adicionais: [texto persistente e Inspector](test/critical/universal-editing-077.png), [hover nos containers](test/critical/container-hover.json). Para visualizar itens, abra o contexto da interface em **Subinterfaces / contexto** e use o painel de inventário/simulação para preencher os slots; os dados de teste não são inseridos no resource pack. Slots vazios não recebem itens inventados automaticamente.
