# R51 — Inspector, bindings duplicados e conta-gotas temporário

Pedidos humanos de27/10: primeiro clique em botão deve mostrar suas ferramentas/texturas; dados técnicos não devem dominar o Inspector; sem seleção o simulador mostra os símbolos do documento/dependências. Alt deve ativar conta-gotas temporário e soltar deve restaurar ferramenta. Duplicar elemento e editar bindings deve atualizar seleção, simulador e preview. Painéis invisíveis devem continuar selecionáveis sem editar seu JSON.

R51 implementa identidade runtime/source após duplicação em factory herdada; primeiro clique na legenda de outro botão seleciona o composto, preservando edição interna posterior. Inspector reinicia scroll ao trocar controle; diagnóstico técnico e simulação arbitrária ficam recolhíveis. Sem seleção o escopo automático usa documento/dependências, sem impor catálogo inteiro do motor. Alt amostra RGBA sem pintar nem trocar ferramenta-base, sai no keyup/blur e não captura campos de texto. Ação externa tem ícone próprio e erro não desaparece pelo movimento do cursor.

Documentação offline ganhou exemplo interativo minute_texture_conversion: diferença entre sufixo textual01 e conversão explícita (0 + sufixo) para1. Demonstrações aparecem antes das instruções, com fonte preservada. Não é prova de coerção implícita nativa. Referência: https://wiki.bedrock.dev/json-ui/type-conversion .

Validação:489PASS/0FAIL/1SKIP em490 unitários. GUI fonte/ASAR de Inspector, Alt, duplicação e documentação passaram; launcher portátil passou. Teste no server_form real confirmou8 imagens nos4 estados, sem alterar original; textura de relógio ausente nesse cenário continua diagnosticada e não comprova fidelidade. Editor externo usa IPC interceptada para testar chooser/cópia/aplicação/argumento literal, não execução de Aseprite. Teste adicional de duplo clique em Panel/Stack vazios passou sem modificar fonte. Nenhum novo teste no Minecraft. Fonte/ASAR comparados por hash;45 arquivos em271 entradas.

Falhas de teste preservadas: teste de binding lia server_form mutável do usuário e assumia prefixo13; atualizado para fixture imutável extraída do anexo real, sem mudar parser para acomodar expectativa. Teste novo de seleção usou pan inexistente; corrigido para coordinates().toClient antes da execução aprovada. Primeiro fixture de seleção de botão supunha ignorar promoção de Grid; trocado por factory em panel sem mudar essa semântica.

Frames solicitados: Pictures/ewste tem minute0..minute59;61 originais preservados em originais-antes-da-renumeracao-20261027-202413. Fechamento61 era idêntico ao1. Spritesheet minute.png permanece intacta. Hashes/mapa: artifacts/v08-r51-minute-frames.json.

R51 interna:118268364bytes;SHA2567d0af1ab26324eb02443a98109b495e34fdf3df8e92a24b0bba94ad24b9361fe. ASAR e4971cab1a0281ec2cd853af833870bc06571e8e62b26e12f505241d4347919c. NotSigned; reputação/scan novo não avaliados. WebR41 intacta.0.8 ainda bloqueada pela auditoria integral.

Próxima ação: reproduzir tremor no perfil real e transições fullscreen com métricas; melhorar apresentação numérica dos keyframes sem reduzir precisão interna, depois demais critérios P0/matriz. REA Minecraft permanece EPERM, sem bypass. Stack vertical reserva a altura declarada do filho direto; imagem dentro de label pode transbordar sem reservar espaço. Não alterar engine para expandir esse label silenciosamente.
