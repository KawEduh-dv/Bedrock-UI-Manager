# Bedrock UI Studio 0.7.12 — origem e fidelidade verificáveis

A atualização corrige uma falha reproduzida de reabertura: addDocument ativava uma aba existente pelo caminho e descartava silenciosamente o texto recém-lido do disco. Uma aba sem alterações agora recebe uma nova instância de documento quando o conteúdo muda. Alterações locais não salvas são preservadas, com aviso de conflito e hashes distintos. Não foi acrescentada uma exceção de renderização para a bigorna.

## Identidade do caso real

Arquivo aberto no Studio e instalado no pack confirmado pelo usuário:

`C:\Users\KawEduh.DESKTOP-1MNB16I\AppData\Roaming\Minecraft Bedrock\Users\Shared\games\com.mojang\development_resource_packs\OreUI_API_RP\ui\anvil_screen.json`

- Namespace: `anvil`.
- Raiz: `anvil_screen@common.inventory_screen_common`.
- SHA-256 original: `e7667d183c6ef7db88f9601a696ddc8e1726a41530443a99b3013913ac190641`.
- O mundo observado foi `better dogs`. Seu world_resource_packs.json lista primeiro o UUID `6d3c1462-c776-45b5-a6b5-06a4e3c44249`, versão 0.1.0, correspondente ao manifest do OreUI_API_RP. A busca por esse UUID nos manifests sob Minecraft Bedrock/Users encontrou somente essa pasta.
- A identidade em memória foi comparada com os bytes lidos do arquivo físico. Ambos os hashes coincidiram nas provas do arquivo original e da variante.

O símbolo vem de `plus_sign_icon@anvil.plus_sign_icon`, dentro do painel `plus`. A cadeia efetiva do arquivo editado é:

```text
anvil_screen (screen)
└── variables_button_mappings_and_controls (input_panel)
    └── plus (panel)
        └── plus_sign_icon (image)
```

Portanto, nesse arquivo o painel plus já saiu da receita. Não é uma imagem ainda controlada pelo Grid. A imagem usa offset [65,-20] e size [13,13]. O painel tem anchor_from top_left, anchor_to top_left, offset [188.662,81.02] e size [26.892,16.56].

## Por que parecia diferente

A hipótese de arquivo errado foi investigada por caminho, UUID, hash e reconstrução independente. Na prova atual, o original correto foi carregado. Há também a falha separada da aba antiga descrita acima; sua existência não demonstra que toda captura anterior foi causada por ela.

O painel desagrupado do arquivo legado está preso ao canto da tela inteira. A janela da bigorna permanece centrada. A comparação foi repetida com o mesmo conteúdo e viewport lógico de 640×346,6667, correspondente à captura de 1920×1040 com escala de UI aproximadamente 3. Nesse contexto, o Studio também coloca o símbolo fora da janela: posição lógica [260.608,62.8]. O zoom do canvas apenas amplia essa composição.

Uma variante de diagnóstico preservou a hierarquia e todas as outras edições, convertendo somente a ancoragem do painel para o centro. Seu SHA-256 é `3a6a4f6b60adf08d8b8f8292ec525f575a9f0242b005cbbaef48fe32e8ed9815`. No mesmo viewport, o símbolo fica em [340.608,101.1333333333]. A variante foi temporariamente instalada com backup e guarda de hash, e o mundo foi recarregado. O Minecraft mostrou o símbolo dentro da janela, ao lado do título, consistente com a composição reconstruída no Studio.

Isso verifica a localização relativa do símbolo neste caso; não é uma afirmação de equivalência pixel a pixel de fontes, arredondamentos, itens simulados ou todos os controles do Minecraft. A prova nativa foi da variante legada de ancoragem. As duas novas operações de desagrupamento foram verificadas separadamente em testes de aplicativo, exportação/reabertura e múltiplos viewports.

O arquivo original foi restaurado byte a byte, com o hash original conferido. A variante carregada permaneceu temporariamente em memória até sair/reabrir o mundo. Após a recarga, foi capturado novamente o original com o símbolo fora da janela. A versão não altera automaticamente JSONs antigos ao abri-los.

## Ferramentas disponíveis

Em **Ferramentas de prévia**:

- **Rastrear origem da UI**: caminho físico e solicitado, caminho relativo, pack/manifest, tamanho, data, hash de disco e memória, revisão, alterações não salvas, namespace, raiz e seu arquivo, pilha de recursos, identificação disponível da biblioteca vanilla, assinatura e contadores do cache. Caminhos de abertura passam por realpath para resolver aliases físicos. Bibliotecas antigas sem metadados de versão mostram null, sem inventar versão.
- Ao selecionar um controle, o mesmo relatório inclui instância, definição, arquivo, pai imediato, dono efetivo de layout, anchors, offset, size, posição local/global e cadeia acumulada de composição.
- **Verificar fidelidade do documento**: reconstrói o documento e as dependências a partir dos textos, usando novas instâncias de Document e Registry e nenhum override de preview; compara geometria, presença e parentesco por controle com a árvore exibida. O relatório distingue essa verificação de uma confirmação do conteúdo carregado pelo Minecraft.
- O relatório também conserva a cadeia antes/depois da última operação estrutural de desagrupamento.
- **Comparar captura**: importação PNG, opacidade, escala, deslocamentos, sobreposição/diferença e área da janela na captura. É possível alinhar essa área ao painel selecionado pela largura, preservando proporção, sem comparar cenário/HUD como se fossem geometria da janela.

A leitura de diagnóstico não altera a referência usada na proteção de salvamento do arquivo. Nenhum hash ou reconstrução foi adicionado ao ciclo de movimento do mouse.

## Evidências e regressões

- 150 testes unitários passaram, incluindo comparação de árvores, rastreamento e hash/revisão.
- Teste real de Electron: mesmo arquivo aberto novamente; dois packs com arquivos de mesmo nome; alteração externa seguida de abertura; conflito com edição local; identidade física; salvamento em cópia; fechamento da aba; reabertura física; reconstrução independente; seleção e painel de rastreamento.
- Os testes de identidade/reabertura e do arquivo instalado também passaram no executável empacotado final.
- Testes da bigorna: desagrupar só imagem ou célula inteira, arraste independente, demais controles preservados, Undo/Redo e salvar/reabrir.
- A reconstrução das dependências e a auditoria são ações sob demanda. O cache de texturas é preservado. Não há novo benchmark global de FPS ou ganho percentual nesta entrega.

Artefatos locais em test/critical:

- `installed-pack-proof-0712.json`: hash e árvore da variante durante sua instalação temporária.
- `installed-pack-proof-0712-original.json`: hash e árvore do original restaurado, no mesmo viewport.
- `installed-pack-preview-0712-original.png`: preview do original.
- `minecraft-relative-plus-0712.png`: captura real da variante no Minecraft.
- `minecraft-original-restored-0712.png`: captura real do original após restaurar e recarregar o mundo.
- `fidelity-identity-0712.json` e `fidelity-origin-0712.png`: regressão de identidade e ferramenta do aplicativo.
- `native-swap-0712.json`: hashes e confirmação da restauração.

A cópia de diagnóstico está em release/fidelity-test-0.7.11/ui/anvil_screen.json. Ela preserva as outras edições, mas assume 480×270 como resolução de autoria do arquivo legado. Não deve ser apresentada como correção universal para qualquer arquivo.
