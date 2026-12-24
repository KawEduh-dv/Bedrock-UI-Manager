# Sliders globais —24/10/2026

Complemento humano LIVE-017: acabamento mais estilizado em TODOS os sliders. A implementação cobre input[type=range] existentes e criados dinamicamente, sem mudar os nós nem envolver inputs em wrappers.

Visual: trilho de8px com preenchimento verde proporcional, puxador22×22px com relevo/pega, alvo28px, hover/active/foco/disabled e temas escuro/claro. O valor aparece somente no hover/foco, localizado por Intl.NumberFormat. O tooltip é único, inclusive em diálogos modais, e acompanha resize/scroll. Os campos numéricos comuns não são convertidos em sliders.

RangeDesign instala uma MutationObserver para inserção/limites e uma ResizeObserver que observa apenas o input ativo. Eventos são delegados. Accessors configuráveis por elemento encaminham value/valueAsNumber ao setter nativo e atualizam apenas o preenchimento; não alteram HTMLInputElement.prototype nem produzem input/change sintéticos. Accessors pré-existentes de frameworks são respeitados. Remover o input restaura os accessors originais; dispose remove observadores/listeners. Não há RAF de polling ou loop ocioso.

Evidência fonte: test/range-design-ui.js exercita os controles existentes e100 inputs novos em diálogo, valores negativos/decimais, value/valueAsNumber, min/max, um evento de teclado, foco/hover, disabled, fechar modal, remoção, reinstalação e protótipo intacto. test/ore-range-ui.js cobre tema escuro/claro, clique, Arrow/Home/End e contraste/estados computados. Capturas v08-ore-slider-detail-dark.png e v08-ore-slider-detail-light.png; testes v08-range-design-ui.log/v08-ore-range-ui.log. Firefox tem CSS correspondente, mas não foi testado: runtime verificado é Chromium/Electron.

Regressão de input: artifacts/v08-r22-input-ui.log e v08-input-performance-r22-source.json registram teclado real, troca de seleção e resize com400 labels, fonte/revisão/foco/DOM preservados em normal e In Game. Perfil de edição com120 labels/140 commits medidos: mediana60.4ms, P95 77.3ms, primeiras20 68.4ms/últimas20 58.8ms (v08-animation-session-r22-source.json). Ensaio local de uma compilação fonte anterior apenas às últimas alterações de invalidação da biblioteca/tooltip; não representa FPS, todos os packs ou sessões de horas, nem atribui melhoria de desempenho ao estilo.

369 unitários passaram em v08-r22-final-unit.log. ASAR r22 PASS: v08-r22-asar-range-ui.log/v08-r22-asar-ore-ui.log; input em v08-r22-asar-input-ui.log. Hash/build registrados no handoff. Auditoria0.8 continua reprovada e o projeto integral permanece ativo.
