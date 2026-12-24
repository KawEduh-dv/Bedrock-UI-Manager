# Movimento por setas — 25/10/2026

O caminho anterior gravava/reprocessava o documento a cada keydown. O novo OffsetNudgeSession acumula passos exatos de1 unidade, projeta no preview por RAF e confirma uma operação ao finalizar a sequência. Número, px e coeficiente percentual são preservados; `%s` também é reconhecido. Sequências de direção diferente após soltar ficam em Undo separado. Auto-key usa o controle selecionado/playhead, não o ancestral animado.

Escape cancela. Salvar, trocar seleção, comandos e perda de foco confirmam antes da ação. Alteração concorrente de fonte/seleção/contexto invalida a projeção e bloqueia repetições antigas até soltar. A fonte recém-digitada é resolvida antes de iniciar; não sobrescrever offset novo com a árvore antiga. Sem debounce que descarte passos. O estado dirty só muda quando a pendência muda.

Comparação local:120 labels estáticos+alvo,32 keydowns síncronos do navegador e keyup. Não mede repetição do Windows, FPS nativo ou todos os packs. r22ASAR:32 revisões/Undo; handlersP95 entre67–113ms. Fonte finalr23:uma revisão/Undo,2–3 frames; handlersP95 de0.1–0.2ms. A confirmação custa106–143ms nesse cenário e continua sendo uma pendência de desempenho. Métricas brutas em artifacts/v08-nudge-performance-r22-asar-before.json e v08-nudge-performance-r23-source-final.json.

GUI física separada verifica repetição a2×zoom,1%/px, direção/UndoRedo, Escape, flush ao salvar/selecionar, edição concorrente, fonte recém-digitada e Auto-key com animação compartilhada. A melhora no handler não prova ausência de travamento na confirmação, em sessões longas ou workspaces reais grandes. P0 permanece ativo.
