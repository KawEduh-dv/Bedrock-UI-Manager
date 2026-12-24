# Inspector de animações e custo de edição — r19,24/10/2026

## Funcionalidade

O Inspector normal foi integrado ao modo Animações em uma aba por ícone. Dois destinos explícitos: Keyframe e Layout base. Nos seis canais offset/size/alpha/color/uv/clip_ratio, a confirmação edita o frame exato do playhead; Auto-key insere quando permitido. Digitação válida usa uma projeção temporária, sem mudar o arquivo. A primeira edição especializa a faixa localmente, preservando definição compartilhada e irmãos. Alterar seleção/ancestral não redireciona a escrita para a faixa anterior.

Foco e scroll do Inspector são preservados na atualização do mesmo controle/aba/modo. No tempo exato do frame, o valor digitado é lido diretamente, sem resíduos de interpolação. Outros campos exigem Layout base. O campo clip_ratio agora usa o mesmo editor numérico com faixa0..1 e passo.01;0 é sugestão de autoria, não verificação de default nativo.

## Gargalos observados e alterações

O CPU profile em artifacts/v08-animation-cpu-r19-cpu-timeline.json e o resumo com trechos de identificação em v08-animation-cpu-summary.json apontaram Registry.set/lookup, índice de referências, reconstrução do Inspector e operações de DOM/CodeMirror. O perfil é de uma compilação intermediária do próprio Studio; o bundle intermediário completo não foi retido. Serve para diagnóstico, não para inferir o Minecraft.

O Inspector normal e a Hierarquia ficavam ocultos em Animações, mas eram reconstruídos em cada commit. Agora atualizam ao retornar à edição normal. Um observador no teste GUI confirma0mutações nesses dois painéis durante os commits e atualização com valores atuais no retorno. Os índices de documentos imutáveis não são descartados quando outro arquivo muda; lookup mantém a precedência de packs e escopos. O código do mesmo documento recebe uma substituição só do trecho alterado, preservando o cursor em texto não afetado e reduzindo retokenização. A troca entre arquivos continua substituindo o buffer de forma explícita.

## Medição reproduzível

Mesmo computador/Electron42.11.15, perfil temporário,120labels estáticos+1label animado,30edições de aquecimento+140medidas por fase. Cada edição usa o pipeline real de commit/render do editor, com uma oportunidade de repaint entre operações. Teste: test/animation-session-profile-ui.js. São operações programáticas de edição; testes separados usam teclado/mouse reais. Não são FPS, tempo de frame, horas de uso ou equivalência nativa.

| Ensaio | Mediana do commit | P95 | Primeiras20 | Últimas20 |
|---|---:|---:|---:|---:|
| r18 ASAR, timeline | 139.8ms | 177.7ms | 146.0ms | 136.9ms |
| r19 ASAR, mesma timeline | 63.4ms | 74.5ms | 71.5ms | 61.5ms |
| r19 fonte, novo Inspector | 64.0ms | 75.0ms | 69.6ms | 64.7ms |

Redução de 54.6% da mediana no ensaio equivalente empacotado. Uma execução local por versão; não extrapolar para outros packs, GPUs ou máquinas. O custo absoluto ainda pede otimização em projetos grandes.

## Memória e limites

Na sessão fonte de340edições, controles/faixas/definições/DOM ficaram estáveis dentro de cada fase; histórico atingiu o limite300. Na fase do novo Inspector, V8 apósGC foi de122573048 para125489076bytes, enquanto o histórico passou de202 para300entradas e reteve aproximadamente17666744bytes de textoUTF16. Isso não prova ausência de vazamento por horas; performance.memory da primeira execução era grosseiro e não foi usado para alegar igualdade de memória entre versões. Caches/recursos nativos/GPU precisam de perfil próprio.

## Evidências

- v08-animation-session-r18-asar-baseline.json/.log
- v08-animation-session-r19-source.json e r19-optimized.json: intermediários preservados
- v08-animation-session-r19-minimal.json/.log: duas fases e medidas V8
- v08-animation-session-r19-asar.json/.log: confirmação no pacote
- v08-animation-properties-ui.log e v08-r19-asar-properties-ui.log
- v08-animation-properties-channels-ui.log e v08-r19-asar-channels-ui.log
- v08-editor-patch-ui.log e v08-r19-asar-editor-patch-ui.log
- v08-r19-asar-caret-ui.log e v08-r19-asar-input-ui.log
- v08-r19-final-unit.log:361unitários PASS

## Pendências preservadas

Arraste de keyframes/resize em todas as combinações de unidades e containers, cliques de seleção que não devem criar frames, fluxos de edição de factories/templates/variantes, grupos persistentes e reprodução conjunta, ações nativas em arquivos humanos e sessões extensas em packs grandes. Monaco permanece pendente e CodeMirror ativo. Biblioteca offline visual, fidelidade do cavalo/REA e restante da matriz0.8 não foram substituídos por este módulo. Não gerar0.8 nem desligar o PC nesta etapa.
