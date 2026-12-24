# Relatório final da revisão completa

Este é o relatório de entrega da revisão completa do Bedrock UI Manager pedida em `PROMPT_ORIGINAL.md`. Ele cobre a auditoria de 05/11/2026 e as três ondas de correção, até o commit `13e89b9` da branch `manager/revisao-completa`.

Cada número aqui vem de um arquivo do repositório ou dos registros da fusão. Onde algo não foi feito ou não foi testado, isso está dito. Nada foi conferido dentro do Minecraft.

Documentos de apoio, todos nesta pasta:

| Arquivo | O que tem |
| --- | --- |
| `AUDITORIA.md`, `auditoria-bruta.json` | A auditoria por subsistema |
| `INVENTARIO.md` | 468 funcionalidades, cada uma com classe e evidência |
| `PLANO.md` | O plano por ondas e frentes |
| `DEFEITOS.md`, `estado-defeitos.json` | Cada defeito, com estado, commit, nota e teste |
| `DECISOES.md` | D1 a D184, cada uma com o porquê |
| `TRIAGEM_TESTES.md` | A triagem da suíte de interface no começo |
| `DESEMPENHO.md` | As medidas da seção 14 do pedido |
| `REPRODUCAO.md` | Os scripts da auditoria rodados de novo contra o código corrigido |

`DEFEITOS.md`, `AUDITORIA.md` e `INVENTARIO.md` são gerados por `node scripts/revisao-relatorio.mjs`.

## Resumo

### Defeitos

São 338 defeitos: 237 da auditoria e 101 achados depois, pelas frentes, pelas revisões, pelas fusões, pela reprodução da auditoria e pela bateria do jogo.

| Prioridade | Total | Corrigidos | Parciais | Abertos | Não reproduz mais |
| --- | ---: | ---: | ---: | ---: | ---: |
| P0 | 15 | 15 | 0 | 0 | 0 |
| P1 | 45 | 45 | 0 | 0 | 0 |
| P2 | 73 | 72 | 0 | 1 | 0 |
| P3 | 149 | 106 | 16 | 24 | 3 |
| P4 | 56 | 31 | 0 | 23 | 2 |
| **Total** | **338** | **269** | **16** | **48** | **5** |

Um defeito só conta como corrigido quando tem commit e teste executado (regra do `PLANO.md`). Os commits citados no estado foram conferidos com `git cat-file -e` e estão todos no histórico de `13e89b9`.

O único P2 aberto é a FID-02, que espera uma decisão da pessoa. Não há P0 nem P1 abertos.

### Testes

| Suíte | Resultado | Onde |
| --- | --- | --- |
| Unitários (`node --test test/*.test.js`) | 1839 aprovados | 1837 na regressão de `1aa0e04`, mais 2 testes das correções finais (`animation-endpoints` e `main-menu-english`) |
| Interface, última rodada completa (`1aa0e04`) | 410 no total: 381 aprovados, 1 instável, 0 com tempo esgotado e 28 bloqueados | `artifacts/fusao3/ui-regressao-2` na worktree de integração |
| As 4 correções finais | Testadas nos testes ligados a elas | Veja "Correções finais" abaixo |
| Build, `verify-dist`, prettier e `check-code` | Aprovados em `1aa0e04` | Regressão da fusão da onda 3 |

No começo da revisão, a suíte de interface tinha 116 aprovados e 128 reprovados (`TRIAGEM_TESTES.md`). Na fusão da onda 2, eram 348 aprovados, 0 reprovados e 28 bloqueados.

O instável da última rodada é `recovery-review-ui.js`, com o erro do Playwright "Resulting promise was garbage collected". Rodado sozinho 3 vezes, passou nas 3 (12 de 12 cada), e passou na primeira suíte. Os 28 bloqueados são os mesmos da linha de base: faltam packs de terceiros e variáveis `STUDIO_*`.

### Commits

De `8e85bc3` (registro da auditoria) até `13e89b9` há 463 commits na branch, 16 deles de fusão.

| Trecho | Commits |
| --- | ---: |
| Auditoria e onda 1, até `01a3078` | 234 |
| Onda 2, de `01a3078` a `c490d3e` | 147 |
| Onda 3 com fusão e regressão, de `c490d3e` a `1aa0e04` | 77 |
| Correções finais, de `1aa0e04` a `13e89b9` | 5 |

Nada foi enviado para o remoto (sem push).

## O que cada onda fez

### Auditoria (05/11)

Nove auditorias por subsistema e uma de lacunas. Resultado: 237 defeitos, 468 itens de inventário e as decisões D1 a D30. Um executável desempacotado (`win-unpacked`) foi aberto e testado nessa fase e depois apagado; o instalador portátil não foi gerado (`AUDITORIA.md`).

### Onda 1: arquivos, recuperação, exportação, herança, texturas e infraestrutura

Seis frentes. 101 defeitos corrigidos com teste, 108 de 237 contando os 7 de antes, e BLD-17 parcial. Decisões D31 a D70. Oito defeitos novos. Inclui a busca da base vanilla com Documentos redirecionado (BLD-02), o runner que separa testes bloqueados (BLD-05) e a triagem da suíte de interface. Registrado em `01a3078`.

### Onda 2: experiência de edição

Seis frentes: desenho, inspector, animações, fidelidade, ux e biblioteca. 112 corrigidos (220 de 293), 11 parciais, 2 que não reproduzem mais. Decisões D71 a D130. 48 defeitos novos. A fusão terminou com 348 aprovados e 0 reprovados na interface, e 1747 unitários. Registrado em `c490d3e`.

### Onda 3: acabamento

Quatro frentes a partir de `c490d3e`, cada uma com revisão independente:

- **edicao**: os P1 e P2 novos do Inspector (INS-027 e INS-026), gestos com medida de vários termos (DES-31, DES-33), pixels inteiros (DES-27), a pergunta da D31 no fluxo (DES-26), o aviso no status do arraste em Stack e Grid (DES-32) e restos do Inspector. A revisão achou e corrigiu o slot que ainda gravava fração (bf8ddf5).
- **anim3**: interpolação por unidade (ANIM-39), from e to ausentes (ANIM-40), exclusão com herdeiro (ANIM-45), fade com filhos (ANIM-48), trabalho de sprite não salvo (ANIM-37), herança de definição (ANIM-38), FID-18 e FID-19, entre outros. A revisão corrigiu um salto falso na cadeia (4bb1c90).
- **interface**: tutorial em seis passos (UX-20), menus Editar e da Hierarquia (UX-11, UX-17), enquadramento automático (UX-23), teclado nos menus (UX-24), tradução por partes (UX-26), busca e demonstrações da Biblioteca (BIB-27, BIB-29 a BIB-32) e outros. A revisão corrigiu duas regressões (c89eb8f e 172adea) e mostrou que a UX-30 quebrava `vanilla-library-layout-ui.js`.
- **infra3**: CSS formatado pelo prettier (BLD-22), runner de testes (BLD-23, BLD-25, BLD-28), guarda da base vanilla (BLD-27), worker de preparação reaproveitado (BLD-15), testes de tempo (BLD-24, parcial), a medição de desempenho e a reprodução da auditoria. A revisão corrigiu duas regressões do runner (9192035 e 6f0d91a).

**Fusão** (`fix/integracao3`): infra3 e anim3 entraram sem conflito; edicao e interface tiveram conflito nos CSS, resolvido a partir da versão formatada (D133). O verificador de linhas perdidas não achou perda sem querer: as linhas marcadas eram CSS reformatado e a lógica da BIB-32 reescrita sobre o helper da ANIM-48 (D135).

**Regressão**: a primeira suíte teve 4 reprovados. A causa era uma só: o aviso da DES-32 quebrava a barra de status em duas linhas, a página rolava e o canvas andava 5 px no meio do arraste. Corrigido em `db5f85f` (DES-38, D132). O portão de formatação passou a valer para `src/app.js` (`35fbff0`, D134), e a troca de asserção da UX-30 foi registrada (D131).

**Correções finais**: a reprodução da auditoria achou 4 defeitos que estavam corrigidos e ainda reproduziam num caso vizinho. Os quatro foram corrigidos de novo e continuam como corrigidos, com a correção nova na nota (D182):

| ID | Caso vizinho | Commit | Teste |
| --- | --- | --- | --- |
| INS-013 | Clique no filho do stack pelo canvas deixava a explicação em y=2014, fora da área visível | `eb0b562` | `test/inspector-flow-child-ui.js`, caso novo |
| ANIM-19 | De e Para com soma e espaços, como `100% - 10px`, falhavam | `485f339` | `test/animation-endpoints.test.js` |
| BIB-26 | Menu "Ferramentas" em português na interface em inglês | `44d29c8` | `test/main-menu-english.test.js` |
| BIB-28 | Rótulo "formulario" sem acento | `3bcb06b`, `13e89b9` | `test/help-typography.test.js` e `test/reference-runtime-inputs-ui.js` |

Os três testes unitários dessa tabela foram rodados de novo ao escrever este relatório: 6 de 6 aprovados.

Saldo da onda 3: 49 defeitos corrigidos, os parciais foram de 11 para 16, 5 não reproduzem mais, 45 defeitos novos entraram e foram registradas as decisões D131 a D184.

## As 17 entregas do pedido

| Nº | Entrega | Situação | Onde |
| --- | --- | --- | --- |
| 1 | Auditoria técnica | Feita | `AUDITORIA.md`, `auditoria-bruta.json` |
| 2 | Inventário funcional | Feito, como fotografia de antes das correções | `INVENTARIO.md` (468 itens) |
| 3 | Plano de correções priorizado | Feito | `PLANO.md`, prioridades P0 a P4 em `DEFEITOS.md` |
| 4 | Código corrigido | Feito para 269 defeitos | `DEFEITOS.md`, com commit e teste por defeito |
| 5 | Funcionalidades incompletas finalizadas | Em parte | Na onda 3: menus Editar e da Hierarquia, guias de uso dentro da Biblioteca, demonstrações de factory e coleção. Ficam 16 parciais e 48 abertos |
| 6 | Melhorias de UX/UI | Em parte | Defeitos UX corrigidos em `DEFEITOS.md`; UX-11, UX-17, UX-21, UX-22, UX-23, UX-24, UX-26 e UX-30 parciais |
| 7 | Biblioteca de documentação revisada | Em parte | BIB corrigidos em `DEFEITOS.md`; BIB-11, BIB-14 e BIB-20 parciais. As descrições da wiki não foram copiadas (D175) |
| 8 | Testes automatizados criados ou ampliados | Feito | `test/`: 355 arquivos de teste unitário e 409 de interface hoje; desde a auditoria, 606 arquivos de `test/` mudaram |
| 9 | Testes executados e resultados registrados | Feito | Seção "As cinco categorias de teste"; nota de cada defeito; `TRIAGEM_TESTES.md` |
| 10 | Evidências de validação | Feito, sem o jogo | `REPRODUCAO.md`: 191 dos 220 corrigidos até a onda 2 não reproduzem pelos scripts da auditoria |
| 11 | Melhorias de performance comprovadas | Uma correção comprovada | `DESEMPENHO.md`: `usageFrame` foi de 20 a 60 ms por chamada para menos de 0,1 ms |
| 12 | Dependências organizadas | Conferidas, com uma pendência | A auditoria conferiu imports e lockfile (`INVENTARIO.md`). A onda 1 mudou `package.json` e o lockfile, e a frente infra pede `pnpm install` com rede antes de um release |
| 13 | Sistema de build validado | Em parte | `pnpm build`, `verify-dist`, prettier e `check-code` passam em `1aa0e04`. O empacotamento não rodou |
| 14 | Novas builds locais | Só o `dist/` | Build portátil e instalador não foram gerados: precisam baixar ferramentas |
| 15 | Changelog técnico | Em parte | `CHANGELOG.md` tem 4 itens em "Próxima versão". O detalhe técnico está em `DEFEITOS.md`, `DECISOES.md` e no histórico do git |
| 16 | Lista de limitações conhecidas | Feita | `DEFEITOS.md` (abertos e parciais) e a seção "O que não foi feito" abaixo |
| 17 | Recomendações futuras com evidência | Feitas | "Candidatos medidos" em `DESEMPENHO.md` e "Próximos passos" abaixo |

## Desempenho

Resumo de `DESEMPENHO.md`, medido na frente infra3 com a máquina dividida entre quatro frentes:

- **Build**: `vite build` levou de 21,5 a 47,5 s. O `dist/` tem 8,1 MB; o Monaco fica num pedaço separado, carregado só quando é usado.
- **Inicialização**: primeira janela em 378 a 840 ms; recarga até pronto em 1,85 s com a janela visível. Nenhum ponto domina, então nada mudou aqui.
- **Memória e CPU**: parado, a CPU fica em 0 a 0,1%, e nenhum quadro é pedido. Com quatro telas da base abertas, o renderer chega a 651 a 830 MB, com 148 MB de heap JS; a origem do resto não foi atribuída (BLD-37).
- **Vazamentos**: abrir e fechar a mesma tela 8 vezes não deixou nós, listeners, texturas, watchers nem workers sobrando.
- **Abertura de tela**: de 0,85 a 2,7 s na primeira vez; reabrir `chest_screen.json` leva de 0,26 a 0,62 s. A preparação em segundo plano gasta de 10 a 11 s de CPU do worker por tela e devolve cada estado inteiro, com picos de 25 a 80 ms na interface (BLD-36).
- **Soltar um arraste (BLD-14)**: 333 a 521 ms com 856 controles. O layout do soltar caiu de 15 a 45 ms com a correção, mas o total varia mais do que isso com a máquina carregada, então o ganho no total não pode ser afirmado.
- **Corrigido**: `usageFrame` varria os 183 arquivos da base a cada edição. Agora guarda a varredura por documento: de 20 a 60 ms por chamada para menos de 0,1 ms. O resultado é igual ao antigo nas 6339 definições de topo da base. Teste: `test/usage-frame-index.test.js`.
- **Medido e não corrigido**: cada edição refaz a interface inteira (BLD-14), o layout forçado no Inspector (BLD-34), `DefinitionReferenceIndex.uses` (BLD-35), a cena inteira devolvida pela preparação (BLD-36) e a memória fora da heap (BLD-37).

Uma armadilha medida: com a janela de teste escondida, o Chromium dá 1 quadro por segundo, e cada abertura parece uns 2 s mais lenta. Por isso as medidas mostram a janela sem roubar o foco (D180).

## Reprodução da auditoria

Resumo de `REPRODUCAO.md`. Os scripts que a auditoria usou para achar cada defeito rodaram de novo contra o código das ondas 1 e 2 (149 scripts primários, três rodadas de ajuste, variantes e uma rodada sem base vanilla):

| Resultado, entre os 220 corrigidos | Quantos |
| --- | ---: |
| Não reproduz | 191 |
| Ainda reproduz, em parte | 4 (INS-013, ANIM-19, BIB-26 e BIB-28, corrigidos depois) |
| Inconclusivo: o script não chega ao ponto que mede | 20 |
| Sem script: achado durante a correção | 5 |

Nos 20 inconclusivos, a interface mudou no caminho do script (seletores, rótulos e caixas novas). Para cada um, `REPRODUCAO.md` cita o teste de regressão do defeito, que passa na linha de base. Os ajustes feitos nos scripts estão documentados no próprio `scripts/reproduzir-auditoria.mjs`. A reprodução também achou dois defeitos novos: DES-37 e TEX-23.

## O que não foi feito ou validado

- **A bateria do Minecraft está pronta, mas não rodou.** `artifacts/minecraft-bateria/` tem 102 casos (C01 a C93 no pack principal e R01 a R09 nos packs de risco), capturas do app e `ROTEIRO.md`. Nada foi instalado no jogo. Esta sessão não controla o computador, então quem roda é a pessoa ou uma sessão com controle do computador. A pessoa autorizou criar só a pasta `development_resource_packs\bui-manager-validacao` para o pack de teste.
- **Sete divergências da bateria.** Nos casos C05, C30, C32, C33, C38 e C39, C59 e C89, a prévia do app hoje desenha diferente da hipótese escrita no próprio defeito. Viraram defeitos P3 abertos: FID-21 a FID-25, INS-034 e INS-035. Só o jogo decide quem está certo (D183).
- **O build portátil não rodou**, porque precisa baixar ferramentas. O instalador e o portátil nunca foram gerados nesta revisão; só a pasta `win-unpacked` foi testada, na auditoria. Antes de um release falta `pnpm install` com rede: sem ele, o electron-builder leva 9 pacotes antigos para o executável (nota da frente infra na onda 1).
- **FID-02 e DES-24 esperam decisão da pessoa.** FID-02 (P2): a correção contrariava a D23 e quebrava um teste aprovado, então foi desfeita. DES-24 (P3): trocar o confirm nativo pelo diálogo de cópia exige repetir a operação inteira depois da resposta.
- **16 parciais**, com o que falta escrito em cada nota: INS-023, ANIM-28, FID-14, UX-11, UX-17, UX-21, UX-22, UX-23, UX-24, UX-26, UX-30, BIB-11, BIB-14, BIB-20, BLD-14 e BLD-24.
- **48 abertos.** Três vêm da auditoria: FID-02, LAC-10 (Ctrl+S congela a interface de 1,5 a 2,2 s) e LAC-11 (fechar aba à esquerda troca a aba ativa); LAC-10 e LAC-11 não têm nenhuma tentativa registrada no estado. Os outros 45 foram achados depois: DES-24, FID-20 e ANIM-41 da onda 2 (os dois últimos deixados assim pela D158, para não inventar comportamento do jogo) e 42 da onda 3, entre eles as sete divergências da bateria.
- **Decisões que ficaram com o coordenador**: ANIM-50 (o editor de animações grava `propagate_alpha:true` por cima de um false, e o Assistente de ação não), o resumo de compatibilidade que abre mesmo sem problemas (D168), a licença do texto da wiki (D175) e a revisão da D96 (ANIM-52).

## As cinco categorias de teste

O pedido manda separar o que foi testado em cinco grupos. A verdade de cada um:

### 1. Executados e aprovados

- 1839 testes unitários. A regressão de `1aa0e04` rodou a suíte inteira duas vezes, com 1837 de 1837; as correções finais acrescentaram 2.
- 381 testes de interface na última rodada completa (`1aa0e04`), entre eles os 34 testes novos das frentes da onda 3.
- As correções finais nos testes ligados a elas. Os três unitários (`animation-endpoints`, `main-menu-english` e `help-typography`) foram rodados de novo para este relatório: 6 de 6.
- Build, `verify-dist`, prettier em `src/**/*.js`, `src/**/*.css` e `*.cjs`, e `check-code`, em `1aa0e04`.
- Os scripts de reprodução da auditoria: 191 defeitos não reproduzem.

### 2. Executados e reprovados

- Na última rodada completa, 1 caso de `recovery-review-ui.js` reprovou com "Resulting promise was garbage collected". Passou 3 de 3 sozinho e passou na primeira suíte. Fica como instável (BLD-30).
- Na primeira suíte depois da fusão, 4 reprovaram: `anvil-movement-ui`, `container-selection-ui` e `flow-edit-ui` por uma regressão real, corrigida em `db5f85f`, e `external-editor-flow-ui`, instável, que passou depois.
- Instáveis vistos pelas frentes sob carga, que passaram ao rodar de novo: `recovery.test.js`, `resource-sync.test.js` e `import-copies.test.js` entre os unitários (BLD-24), e vários de interface (BLD-30).
- Nenhum teste reprova de forma determinística no último estado registrado.

### 3. Não executados

- A suíte de interface completa depois das 4 correções finais. Rodaram só os testes ligados a elas.
- O empacotamento: build portátil, instalador e `tar.gz`.
- Testes de regressão visual por captura de referência: a auditoria registrou que não existem (`AUDITORIA.md`), e nenhum registro das ondas diz que foram criados.
- `official-install-ui`, que baixa do GitHub, fora da rede que a revisão usa (`TRIAGEM_TESTES.md`).
- 20 scripts da auditoria que não chegam ao ponto que medem. Para eles vale o teste de regressão citado em `REPRODUCAO.md`.

### 4. Bloqueados pelo ambiente

- 28 testes de interface, os mesmos da linha de base. Faltam packs de terceiros (`OreUI_API_RP`, `spire_of_echoes`, `UI Tester RP`, `better_dogs`, Play-Cam e os ZIPs reais) e variáveis `STUDIO_*`. Exemplo: `packaged-beta-ui` precisa de `STUDIO_EXECUTABLE`, o caminho de um executável que não foi gerado.
- O runner separa esses testes com o código 77 e o motivo (BLD-05, BLD-27).

### 5. Verificações manuais pendentes

- Toda a validação no Minecraft: os 102 casos da bateria, as sete divergências e o que as frentes marcaram como "só o jogo confirma" (por exemplo, use_child_anchors com valor que não é true, from ou to ausente, somas com unidades diferentes, `100c%` e `fill%`).
- Abrir e usar o executável empacotado depois do build portátil.
- As decisões da pessoa: FID-02 e DES-24.

## Riscos conhecidos

- **A prévia pode estar errada nos casos do jogo.** Sem a bateria rodada, as decisões tomadas para "não inventar comportamento" (D94, D96, D81, D106) e as sete divergências continuam sem prova.
- **Latência ao editar telas grandes.** Soltar um arraste com 856 controles leva de 333 a 521 ms, porque cada edição refaz a interface inteira (BLD-14). Resolver exige atualizar por subárvore, uma reforma grande em `src/app.js`.
- **Testes instáveis sob carga** (BLD-24, BLD-30). A fila `heavy-slot` ajuda, mas um reprovado isolado precisa de nova rodada antes de virar defeito.
- **Release sem `pnpm install` com rede** leva pacotes antigos para o executável.
- **CSS formatado** (D133): uma branch de fora que ainda tenha o CSS minificado vai dar conflito em todos os CSS de `src`; a resolução é pegar a versão formatada e rodar o prettier no arquivo.
- **Comportamento divergente do fade** entre o editor de animações e o Assistente de ação (ANIM-50).
- **Worker de preparação reaproveitado** (BLD-15): um worker travado fica em uso até a próxima edição (BLD-38, visto no código, sem reprodução).
- `hs_err_pid21696.log` e `replay_pid21696.log` continuam na raiz do repositório principal, ignorados pelo git; a nota da frente infra pede que sejam apagados à mão.

## Próximos passos

1. Rodar a bateria do Minecraft pelo `ROTEIRO.md` e registrar cada caso. Depois, resolver as sete divergências e os itens "só o jogo confirma" para o lado que o jogo mostrar.
2. A pessoa decidir FID-02 e DES-24. O coordenador decidir ANIM-50, D168, D175 e a revisão da D96.
3. Rodar `pnpm install` com rede, gerar o build portátil e testar o executável, inclusive `packaged-beta-ui` com `STUDIO_EXECUTABLE`.
4. Rodar a suíte de interface completa sobre `13e89b9`.
5. Abrir uma frente própria para a atualização por subárvore (BLD-14) e para os candidatos de `DESEMPENHO.md`.
6. Tratar os abertos por prioridade, a começar pelos P3 de animação (ANIM-49 a ANIM-54, ANIM-59) e LAC-10.
7. Com o ok da pessoa: a reescrita de autoria, o push de `manager/revisao-completa` e o PR em rascunho.
