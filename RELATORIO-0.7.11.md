# Bedrock UI Studio 0.7.11 — fidelidade ao desagrupar

## Resultado

O desagrupamento agora distingue retirar somente a imagem de retirar a célula inteira. A operação modifica a hierarquia persistida, conserva os demais grid_position e usa o painel livre adequado como destino. A seleção continua baseada no pai direto, sem promover uma imagem à interface inteira.

A posição é recalculada a partir dos dois sistemas de coordenadas. Percentuais e parcelas em pixels são preservados quando a geometria pode ser expressa de forma afim. Uma reconstrução independente do JSON candidato, sem overrides temporários, verifica a posição antes de aplicar a alteração. Uma divergência acima de 0,01 unidade cancela a operação sem alterar o original. Bindings que controlam diretamente geometria impedem uma conversão insegura. Medidas dependentes de conteúdo ou restrições não representáveis podem exigir dimensões medidas; isso não garante responsividade em todas as condições futuras.

## Comparação com OreUI_API_RP

O arquivo confirmado pelo usuário contém um painel plus desagrupado sob variables_button_mappings_and_controls, com anchor_from top_left e offset fixo [188.662,81.02]. Seu filho tem offset [65,-20]. O painel acompanha o canto da tela, enquanto a bigorna acompanha o centro.

Na mudança de 480×270 para 640×346,6667, a janela da bigorna desloca-se em aproximadamente [80,38,33335], mas a imagem do mais permanece em [260,608,62,8]. Isso explica a diferença entre o preview padrão e o jogo. A interface original foi observada no Minecraft. A variante corrigida ainda não foi validada dentro do Minecraft; os testes da nova operação foram feitos no motor e no aplicativo Electron.

O arquivo original não foi modificado. SHA-256: e7667d183c6ef7db88f9601a696ddc8e1726a41530443a99b3013913ac190641.

Uma cópia de diagnóstico foi gerada em release/fidelity-test-0.7.11/ui/anvil_screen.json. Ela altera somente a ancoragem do painel legado para acompanhar o centro, assumindo a resolução de autoria de 480×270. Não é uma reparação automática do pack. Backup integral em test/backups/anvil-user-e7667d183c6e.json.

## Validação

- 147 testes automatizados passaram; nenhum falhou.
- Desagrupar somente a imagem e desagrupar a célula foram reconstruídos em quatro resoluções lógicas, incluindo a observada no jogo, sem mover os outros slots ou a seta.
- Testes do aplicativo verificaram duplo clique, seleção independente, arraste, Undo/Redo, salvamento e reabertura do JSON.
- Auditoria de exportação avisa sobre posições de grade fora de Grid, pais sem tamanho e ancoragens fixas potencialmente incompatíveis com resoluções diferentes. Os avisos não bloqueiam a exportação válida.

## Custo e limites de desempenho

A validação adicional executa um layout independente por desagrupamento e por salvamento/exportação. Ela não foi adicionada a cada movimento do mouse. O arraste mantém a atualização visual temporária e consolida a alteração ao finalizar. A comparação de nós na auditoria usa um índice por chave, evitando busca quadrática.

Esta versão não inclui um novo benchmark global de FPS, memória ou latência. Portanto, não atribui percentuais de ganho sem medição. O resultado verificável desta atualização é a fidelidade da hierarquia e da geometria persistidas, sem acrescentar reconstruções completas por quadro de arraste.

## Referências

[Propriedades oficiais de JSON UI](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/jsonuireference/examples/jsonuicomponents/ui_element?view=minecraft-bedrock-stable): sistemas de ancoragem, offset, tamanho e composição.

[Amostra oficial da bigorna](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/ui/anvil_screen.json): painéis intermediários e células com posições explícitas.
