# Laboratório diferencial — núcleo e CLI

## Disponível neste ciclo

src/fidelity-comparison.js compara RGBA, cria overlay50% e heatmap, mede erro/pixels alterados e compara bounding boxes/centros/layers/clipping por correspondências explícitas. Não faz matching de controles nativos por adivinhação. Metadados diferentes/ausentes ou DPI/GUI scale inválidos recusam métricas. Dimensões físicas devem ser iguais: não há resampling silencioso que esconda borrões.

scripts/compare-fidelity.mjs aceita dois JSONs de captura e uma pasta de saída NOVA. Não abre Minecraft, não executa código importado e não sobrescreve ensaios anteriores. Produz report.json, heatmap.png e overlay.png somente quando comparável. Cada captura tem width,height,rgba (array de bytes),context e geometry opcional. context exige targetVersion,resourceIdentity,screen,state,platform,locale,logicalSize,dpi,guiScale,fontIdentity.

Exemplo, a partir da raiz do repositório:

    node scripts/compare-fidelity.mjs artifacts/rea-lab-synthetic-inputs/reference.json artifacts/rea-lab-synthetic-inputs/candidate.json artifacts/NOVO-ENSAIO

O exemplo existente artifacts/rea-lab-synthetic-result é GERADO, não Minecraft. Retângulo deslocado2px:80/8192pixels alterados, changedRatio0.009765625; delta geométricoX2. PNGs possuem CRC e descompressão verificados por test/fidelity-cli.test.js.

## Ensaios executados

- ASAR r15 baseline: v08-rea-r15-negative.log/.json reproduz tiledx/y repetindo ambos os eixos, seleção na margem implícita e ignored aplicando texto blocked.
- Fonte: v08-rea-source-image-ui.log/.png; nomes/namespace alternativos, referência herdada, pixels e seleção, fonte JSON intacta.
- ASAR r16: v08-r16-asar-image-binding-ui.log, v08-r16-asar-image-ratio-ui.log; proporção/fill preservados. v08-r16-asar-fit-ui.log mantém fit/retorno sem resizes extras.
- Portátil r16: v08-r16-portable-image-binding-ui.log.
- v08-rea-game-fit-ui.log:60quadros/480eventos, pixels/retângulos iguais,0backing resizes extras.
- v08-rea-input-ui.log: digitação/seleção/resize/IME normal/InGame, DOM/foco/fonte preservados.
- v08-rea-real-input-ui.log e v08-rea-real-input-metrics.json:3358controles/4291bindingNodes reais Ui+,8caracteres por modo,0full/8incrementais e paridade com full forçado. Medianas17.8/19.3ms neste ensaio. Não são FPS da engine nem medição de todos os contextos.
- v08-rea-final-unit.log:348/348PASS; ajuste final de validação de metadados exercido por v08-rea-lab-final-unit.log.

## Ainda falta

Frontend do laboratório no workspace, importar/cortar PNGs e anotar correspondências/capturas, registrar GUI scale e DPI nativos, cenários realmente equivalentes, comparação Minecraft em Desktop/Pocket. Sem isso, não declarar fidelidade nativa a partir dos fixtures locais. Fotos Beacon existentes têm estados de slots diferentes; precisam normalização e contexto antes de métricas.
