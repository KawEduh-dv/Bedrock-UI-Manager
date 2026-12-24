# Desempenho (revisão completa, frente infra3)

Medição da seção 14 do pedido original, feita em 09/11/2026 na branch `fix/infra3` (base `c490d3e`).
Corrigi um gargalo: o que tinha prova e conserto pequeno e isolado. O resto está registrado como
candidato, com o número que o mostra.

## Como medir de novo

Tudo passa pela fila `artifacts/heavy-slot.mjs` e precisa do `dist/` atualizado (`pnpm build`).
Os nomes de função dos perfis só são legíveis com o build sem minificar
(`pnpm exec vite build --base=./ --minify false`). Depois, refaça o build normal.

| Script | O que mede |
| --- | --- |
| `scripts/benchmark-session.mjs [--out=x.json] [--cycles=8] [--profile]` | Primeira janela, pronto, recarga com a janela visível, memória e CPU por processo, CPU e quadros com o app parado, abrir quatro telas da base, abrir e fechar a mesma tela N vezes, abrir e fechar seis telas diferentes. Também conta workers, listeners, nós do DOM, texturas e handles de watcher do processo principal. |
| `scripts/benchmark-drag.mjs [--out=x.json] [--rounds=5] [--profile]` | Tempo do soltar de um arraste (BLD-14) em telas de 210, 419 e 856 controles. Com `--profile` e `--out`, também grava o perfil completo (`.cpuprofile`, abre no DevTools). |
| `scripts/benchmark-usage-frame.mjs [--rounds=20]` | Custo de `usageFrame` com a base vanilla inteira no índice. Roda só no Node, sem Electron. |
| `scripts/benchmark-ui.mjs`, `scripts/benchmark-open.mjs`, `scripts/benchmark-core.mjs` | Já existiam: abertura, painéis, viewport e timeline no Electron, e o layout puro no Node. |

### Cuidados com o ambiente

- A máquina estava dividida com outras três frentes, e a fila avisou várias vezes que havia pouca
  memória virtual livre (5,8 a 6,8 GB). Medidas com Electron variam de 30% a 50% entre rodadas. Por
  isso as comparações abaixo usam a medida que não depende da carga, quando ela existe: layout e
  chamadas no Node.
- **A janela de teste nasce escondida** (`show: false` com `STUDIO_TEST=1`), e o Chromium só dá
  1 quadro por segundo a uma janela escondida. Medido: duas esperas de quadro seguidas levam
  1975 a 2014 ms com a janela escondida (mesmo com `setBackgroundThrottling(false)`) e 12 a 18 ms
  com a janela visível. O app espera pintura (`paintOpportunity`) duas vezes ao abrir, então
  **toda abertura medida com a janela escondida fica uns 2 s mais lenta**. Na primeira rodada, a
  abertura de `chest_screen.json` parecia levar 2,2 s com zero trabalho do worker. A causa era
  essa. `benchmark-session.mjs` chama `showInactive()`, que mostra a janela sem roubar o foco, e a
  fila continua usando a área de trabalho escondida. `benchmark-drag.mjs` e `benchmark-ui.mjs` já
  mostravam a janela.

## Resultados

### Build

- `vite build`: 21,5 a 47,5 s (6 builds com a máquina dividida), 17,8 a 49,8 s sem minificar.
  Uma das rodadas levou 126 s ao todo, contando a espera na fila.
- `dist/`: 8,1 MB. `index-*.js` tem 2,35 MB (734 KB gzip). O Monaco (3,4 MB) já fica num pedaço
  separado, carregado com `import()` só quando o editor de código é usado.

### Inicialização

| Medida | Valor |
| --- | --- |
| Primeira janela, a partir do launch | 378 a 840 ms |
| `studioTest.ready` com a janela escondida, frio | 3,9 a 5,7 s |
| Recarga até `ready` com a janela visível, cache de disco quente | 1,85 s |

Perfil da recarga visível (build sem minificar): montar o índice de recursos custa 637 ms
(`Resources.add`/`rebuild`). Desse total, a leitura das telas da base (`parseUI`) leva 241 ms, a
leitura do arquivo de idioma (`parseLang`) 190 ms e `structureProblem`/`documentLimitIssue`
101 ms. Outros 643 ms são espera de disco e IPC. Nenhum ponto domina, então não mexi.

### Memória e CPU

| Momento | Navegador (principal) | GPU | Renderer (Tab) | Heap JS do renderer | Heap do principal |
| --- | --- | --- | --- | --- | --- |
| Pronto, sem arquivo | 214 a 299 MB | 161 a 170 MB | 327 a 333 MB | 101 MB | 34 a 68 MB |
| Quatro telas da base abertas | 176 a 200 MB | 171 a 183 MB | 651 a 830 MB | 148 MB | 14 a 36 MB |
| Fim da sessão | 183 a 217 MB | 177 a 183 MB | 435 a 509 MB | 129 a 188 MB | |

Os valores de processo são working set. As quatro telas são `anvil`, `inventory`, `hud` e `start`.

- Com o app parado (com ou sem arquivos abertos), a CPU ficou em 0 a 0,1% em todos os processos, e
  nenhum `requestAnimationFrame` foi pedido em 5 s. Não há laço de atualização em segundo plano.
- O renderer chega a 560 a 770 MB privados com 148 MB de heap JS na janela. O resto não está na
  heap principal. Os candidatos são a heap dos dois workers (preparação e diagnóstico) e o canvas.
  Sem atribuição medida, por isso fica registrado aqui sem conserto. O valor desce para 435 a
  509 MB no fim da sessão.
- Cache de texturas: 215 texturas e 2,8 MB decodificados com as quatro telas, sem crescer nas
  voltas seguintes. `Resources.trimImages` limita o cache.

### Vazamentos, listeners e watchers

| Teste | Heap JS | Nós do DOM | Listeners JS | Texturas | Watchers (`FSEventWrap`) | Workers |
| --- | --- | --- | --- | --- | --- | --- |
| Abrir e fechar `chest_screen.json` 8 vezes (voltas 2 a 8) | +0,2 / +0,3 MB | +0 | +0 | +0 | 1 o tempo todo | 1 criado, 0 encerrado |
| Abrir e fechar 6 telas diferentes | de 188 para 129 MB (o cache encolhe) | estável | estável | estável | 1 | 1 |

Os dois sentidos foram medidos depois de coleta de lixo forçada (`HeapProfiler.collectGarbage`).
Não achei vazamento, listener acumulado nem watcher duplicado. O worker de preparação é
reaproveitado entre abas (BLD-15).

### Abertura de projeto e de tela

Medido com a janela visível, depois que a biblioteca terminou de carregar.

| Tela | Primeira abertura | Reabrir (`chest_screen.json`, voltas 2 a 8) |
| --- | --- | --- |
| `anvil_screen.json` | 1,2 a 2,3 s | |
| `inventory_screen.json` | 1,9 a 2,7 s | |
| `hud_screen.json` | 0,85 a 1,5 s | |
| `start_screen.json` | 1,0 a 1,5 s | |
| `chest_screen.json` | | 0,26 a 0,62 s |

Depois de abrir, a preparação em segundo plano (`warmPreparation`, ligada pela configuração de
pré-carregamento) calcula cerca de 24 estados da tela no worker. Cada estado leva de 250 a 620 ms.
São 10 a 11 s de CPU do worker por tela aberta. Cada resultado volta inteiro para a janela e custa
de 25 a 80 ms de desserialização na thread da interface. A sessão completa registrou 64 tarefas
longas (mais de 50 ms), e a maior teve 189 a 266 ms. A interface não trava, mas tem esses picos
enquanto prepara.

### Latência de gesto: soltar um arraste (BLD-14)

Tempo do pointerup até o segundo quadro, mediana de 5 soltares. Entre parênteses, o tempo de layout
desse soltar.

| Controles | HEAD (rodada da etapa 1) | Antes, rodada 1 | Antes, rodada 2 | Depois, rodada 1 | Depois, rodada 2 | Depois, rodada 3 |
| --- | --- | --- | --- | --- | --- | --- |
| 210 | 146 (43) | 225 (63) | 130 (31) | 121 (15) | 161 (17) | 140 (16) |
| 419 | 220 (51) | 326 (76) | 248 (64) | 193 (20) | 197 (22) | 197 (17) |
| 856 | 374 (82) | 521 (96) | 333 (77) | 382 (50) | 356 (59) | 393 (51) |

Valores em ms. O layout caiu de forma consistente, de 15 a 45 ms. O total oscila mais do que isso
com a máquina dividida, então não dá para afirmar o ganho no total.

Perfil do soltar em 856 controles (build sem minificar, antes da correção, total de 611 ms com a
máquina carregada):

```
writeNodeNow 609 ms
  editMany 86 ms (reanalisa o texto inteiro)
  changed → render 519 ms
    renderInspector 189 ms
      renderInspectorView, tempo próprio 136 ms (layout forçado: lê e grava scrollTop depois que a árvore foi refeita)
      renderInspectorContent 53 ms (renderOriginPanel → DefinitionReferenceIndex.uses 38 ms)
    currentLayout 144 ms
      computeLayout 90 ms
      layoutOptions → currentUsage → usageFrame 54 ms   ← corrigido
    draw 61 ms
    renderTree 51 ms
    renderDiagnostics 41 ms (diagnoseDocument do arquivo editado)
    refreshRegistry 24 ms
```

## O que foi corrigido

**`usageFrame` varria a base inteira a cada edição** (commit `fix: moldura de uso não varre a base
inteira a cada edição (DESEMPENHO)`). O app chama `usageFrame` a cada revisão do índice, ou seja, a
cada edição em qualquer aba, para mostrar a prévia no tamanho em que outro arquivo usa a tela. A
função percorria todos os controles dos 183 arquivos da base. O custo não dependia do tamanho da
tela: era o mesmo para uma tela de 10 controles.

- Correção: cada arquivo é varrido uma vez e guardado por objeto de documento (WeakMap), na mesma
  premissa do `DefinitionReferenceIndex`: editar reanalisa o texto e troca o objeto. A ordem dos
  candidatos é a mesma de antes.
- `scripts/benchmark-usage-frame.mjs`: de 20 a 60 ms por chamada para menos de 0,1 ms depois da
  primeira. A primeira chamada continua levando cerca de 46 ms, uma vez por sessão.
- Equivalência: nas 6339 definições de topo da base vanilla, o resultado novo é igual ao antigo em
  todas. 29 delas têm moldura de uso.
- Memória: a heap com as quatro telas abertas foi de 147,7 para 148,2 MB.
- Teste: `test/usage-frame-index.test.js`. O primeiro caso reprovou antes da correção (4 leituras
  de chaves no lugar de 3) e passa depois. Os outros dois casos fixam o comportamento antigo:
  arquivo editado, `$child_control` e usos com tamanhos diferentes.

## Candidatos medidos e não corrigidos

1. **Cada edição refaz a interface inteira.** `render()` refaz a árvore, o Inspector, os
   diagnósticos e o desenho, e `editMany` reanalisa o texto todo. Isso explica a maior parte dos
   333 a 521 ms do soltar em 856 controles. A saída é atualização por subárvore, que é uma reforma
   grande em `src/app.js` e muda o estado síncrono que dezenas de testes de interface leem logo
   depois do gesto (etapa 1, BLD-14). Fica para uma frente própria.
2. **Layout forçado no Inspector.** `renderInspectorView` lê `scrollTop` depois que a árvore foi
   refeita (136 ms de tempo próprio no perfil). Parte desse layout aconteceria no quadro de qualquer
   jeito. Para saber quanto se ganha, falta um trace do DevTools que separe layout forçado de layout
   do quadro.
3. **`DefinitionReferenceIndex.uses` refaz o mapa inteiro a cada revisão do índice.** São 38 ms por
   edição para mostrar a origem no Inspector. A varredura por arquivo já é guardada, mas o
   `registry.lookup` de todas as referências se repete a cada revisão. Ajustar isso exige saber
   quais definições a edição mexeu.
4. **Preparação em segundo plano devolve a cena inteira.** São cerca de 24 cenas de 1250 controles
   por tela aberta, e cada uma custa de 25 a 80 ms de desserialização na thread da interface. Se a
   janela só precisa de parte do resultado, mandar menos tiraria esses picos.
5. **Memória do renderer fora da heap principal** (de 400 a 600 MB a mais com quatro telas). A
   origem não foi atribuída. O próximo passo é medir a heap de cada worker pelo CDP.
