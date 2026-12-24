# Bedrock UI Studio 0.7.6 — validação técnica

Esta atualização corrige a perda de edição após cenários e permite reorganizar filhos de layouts automáticos. Não representa compatibilidade completa com o motor Bedrock. Os anexos e exemplos anteriores continuam sendo referências de regressão; recursos ainda incompletos não são declarados concluídos por esta versão.

## Cenários: causa reproduzida e correção

Na reprodução da 0.7.5, selecionar um contexto ativava automaticamente o modo de arrastar itens. Seu listener de captura interceptava a entrada do canvas com `stopImmediatePropagation`. O editor continuava respondendo a JavaScript, mas a seleção visual ficava bloqueada. Não havia modal aberto na reprodução. Isso distingue esta falha de uma paralisação da CPU, sem provar que todos os travamentos relatados tinham a mesma origem.

O modo de itens agora depende da opção explícita do usuário. Trocar documento limpa ponteiro, arraste e hover antigos. Os caminhos principais de aplicação de cenários usam uma transação com snapshot dos valores simulados, interações, inventário, estado do contexto, seleção, scroll e resolução. A preparação aceita cancelamento; a versão mais recente prevalece. Mudar de documento ou editar os dados invalida uma preparação antiga. Falhas na aplicação ou no commit restauram o snapshot e liberam a interação. Os cenários não escrevem no JSON do pack.

O commit prepara as texturas necessárias antes de apresentar a composição. Há histórico limitado a 40 transações e 64 long tasks, com contadores de bindings, coleções e controles criados. Cancelar uma preparação assíncrona não interrompe uma função síncrona de layout já em execução.

## Grid e Stack Panel

A versão anterior promovia o arraste ao contêiner automático para evitar deslocar todas as instâncias de um template. Isso protegia coleções, mas impedia reorganizar um filho estático individualmente.

Agora, arrastar um filho estático dentro de um grid altera `grid_position`; se a célula está ocupada, troca as posições. Em stack, o arraste altera a ordem dos controles. Os offsets próprios e demais propriedades são preservados. Um marcador mostra o destino antes de soltar. Mover o contêiner inteiro permanece uma escolha explícita.

O cálculo distingue origem do layout, âncoras, offset próprio e posição global. Em grid, a célula é determinada pela coluna/linha e pelo tamanho efetivo da célula; a geometria do filho é resolvida a partir dessa origem. Em stack, a origem avança na orientação do painel conforme a extensão dos filhos participantes. O offset do filho é aplicado sobre a posição calculada: não é zerado nem usado para deslocar o contêiner. O Inspector expõe posição de layout, posição local, offset próprio, posição global e limites de desenho/hit.

Fora do contêiner, um diálogo oferece reorganizar, desanexar, mover o contêiner ou cancelar. Desanexar preserva referências e lógica do controle, cria um espaçador estrutural e calcula o offset no painel livre de destino. A operação tem undo/redo. Alterações em controles herdados são materializadas localmente; não editam o template compartilhado por acidente.

Limites: instâncias geradas por coleção/factory não são convertidas silenciosamente em controles estáticos. Quando há dados simulados disponíveis, é possível reorganizar esses dados. Reanexar atualmente exige grid/stack irmão no mesmo painel. A restauração dos offsets/âncoras originais usa metadados da sessão; depois de reabrir, o fallback é top-left/offset zero. Isso não cobre toda a semântica interna de todos os layouts Bedrock.

## Desempenho medido

Comparação de executáveis empacotados 0.7.5 e 0.7.6, no mesmo computador: Xeon E5-2640 v3, cerca de 16 GiB RAM, Windows 10.0.26300. Mesmo roteiro de 20 cliques físicos em categorias e 10 alternâncias do painel, seguido de repouso e coleta de lixo. Uma execução por versão; não é um intervalo estatístico de confiança.

| Medida | 0.7.5 | 0.7.6 |
|---|---:|---:|
| Categorias: média dos primeiros 10 acessos | 685,86 ms | 623,14 ms |
| Categorias: média das 10 revisitas | 9,30 ms | 8,94 ms |
| Painel: média das primeiras 3 alternâncias | 734,40 ms | 646,57 ms |
| Painel: média das 7 revisitas | 10,46 ms | 9,47 ms |
| RAF: intervalo p95 durante o roteiro | 600,60 ms | 583,90 ms |
| RAF: pior intervalo durante o roteiro | 1034,40 ms | 1318,10 ms |
| Repouso: pinturas / layouts em ~1,2 s | 0 / 0 | 0 / 0 |
| Heap JS inicial após GC | 117,53 MiB | 118,57 MiB |
| Heap JS final após GC | 133,93 MiB | 128,07 MiB |
| CPU acumulada do renderer no fim do roteiro | 28,18 s | 24,93 s |
| Pico working set do renderer | 799,47 MiB | 751,67 MiB |

Há redução de aproximadamente 9,1% na média das categorias frias e 12,0% na média das primeiras alternâncias do painel. As revisitas já eram rápidas. O pior intervalo piorou nesta execução: **não foi atingida fluidez constante na montagem de estados novos**. RAF mede a oportunidade de execução no renderer Electron, não FPS do Minecraft. CPU acumulada inclui inicialização e o roteiro; não é percentual instantâneo durante um clique. GPU uploads não foram medidos. Estes dois snapshots de heap não provam ausência de vazamento em sessões longas.

O motor passou a reutilizar resolução de controles simples sem herança/overlays concorrentes, mantendo bindings e variáveis dinâmicos fora desse cache. A inferência de componentes de slot usa WeakMap por identidade do nó; hit-test evita ordenar novamente a lista a cada movimento. O cache de variantes continua limitado a oito.

Na abertura real pelo explorador, o inventário levou **1130 ms**, com duas montagens e 26 texturas preparadas, zero pinturas intermediárias e zero imagens em carregamento ao liberar a prévia. Preparar antes de apresentar evita montagem visual progressiva; não elimina o custo de abertura. A resolução/layout ainda ocorre na thread da interface. Alguns commits de cenários de inventário continuam levando vários segundos; os registros brutos mostram esse custo e ele permanece uma limitação.

## Como mostrar itens

Abra a composição de inventário/container, entre em **Subinterfaces / contexto** e escolha um contexto detectado. Use **Preencher inventário com itens de teste** ou **Itens e receitas simuladas** para escolher item, coleção, índice e quantidade. Para arrastar itens no preview de edição, marque explicitamente **Arrastar itens no preview**; desmarque para selecionar e editar controles. Categorias do livro recebem dados pelo editor de inventário/categorias. São dados de teste e não alteram o resource pack. Ícones dependem dos recursos carregados do pack e da base vanilla.

## Validação e evidências

Os 112 testes de unidade passaram. Os testes de integração incluem troca física de 12 cenários, rollback após falha injetada, digitação JSON após cenários, cancelamento ao trocar arquivo, grid swap, stack reorder, undo/redo, desanexação, gravação real em arquivo temporário, grid oficial da bigorna e stack oficial da cartografia. Também foram verificados navegação Ctrl+clique, formatação, Tab/Shift+Tab, cenário NPC estudante e abertura preparada no executável 0.7.6.

No executável também passaram Play-Cam, receitas válidas/inválidas, divisão e arraste de pilhas, alternância 2×2/3×3, tema claro e hover em 282 slots de seis containers com zero reconstruções durante o hover. A regressão empacotada também passou para Pokémon/Torre, `main_pokedex`, menu de contexto, sugestões Alt+Espaço com Tab, labels, texturas, Ctrl-hover e nine-slice em 67%, 150% e 200%. O teste de hover passou a usar movimento físico e aguardar o evento correspondente, evitando disputa entre o ponteiro nativo e eventos sintéticos. Detalhes adicionais estão nos registros e testes listados abaixo.

Portable: `release/Bedrock UI Studio 0.7.6.exe`, 116.639.001 bytes. SHA-256: `9AEDE0DC2BDADDAA806E4374174D2EA8CF7BDD106AC206A201718E669CC4AFF4`. As integrações usaram `release/win-unpacked/Bedrock UI Studio.exe`, com o mesmo ASAR empacotado que compõe o portable.

- [Benchmark anterior](test/critical/sidebar-before-076.json) e [novo](test/critical/sidebar-after-076.json).
- [Transações e recuperação](test/critical/scenario-recovery.json).
- [Preparo na abertura](test/critical/open-preparation-076.json).
- [Hover dos containers](test/critical/container-hover.json).
- Capturas reais locais: [bigorna reorganizada](test/critical/anvil_screen-reordered.png), [cartografia reorganizada](test/critical/cartography_screen-reordered.png), [controle desanexado](test/critical/flow-detached.png).

Principais arquivos: `src/scenario-transaction.js`, `src/flow-edit.js`, `src/app.js`, `src/local-property.js`, `src/dependency-tools.js`, `src/layout.js`, `src/model.js`, `src/reactive.js`, `src/geometry.js`, `src/inventory-tools.js`, `src/inspection.js`, `src/dynamic-scenarios.js`; testes de transações, edição de fluxo, recuperação, hover, preparo e benchmark. Versão atualizada no package, HTML, README e inicializador.

## Referências e integração de motor

A [bigorna oficial](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/ui/anvil_screen.json) e os recursos vanilla locais foram usados como regressões, pela mesma implementação genérica dos demais documentos. A [referência oficial de elementos](https://raw.githubusercontent.com/MicrosoftDocs/minecraft-creator/main/creator/Reference/Content/JsonUiReference/Examples/JsonUiComponents/ui_element.md) documenta propriedades de posicionamento, coleções e layouts, mas não fornece uma especificação operacional completa do motor.

A documentação pública consultada de [JSON UI](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/jsonuireference/examples/jsonuilist?view=minecraft-bedrock-stable) e da [API server-ui](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui?view=minecraft-bedrock-stable) não forneceu um SDK público redistribuível para incorporar o renderer Bedrock neste editor desktop. Isso é um resultado da pesquisa realizada, não uma afirmação sobre a inexistência de qualquer possibilidade. Não foi adicionada integração com DLLs privadas/hooks. Canvas2D foi mantido; os dados atuais apontam trabalho síncrono de resolução/layout como problema ainda presente, sem evidência suficiente para prometer que trocar para WebGL/WebGPU o resolveria.
