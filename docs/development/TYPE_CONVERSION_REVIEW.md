# Conversões no interpretador — referência e limites

Pedido direto: considerar https://wiki.bedrock.dev/json-ui/type-conversion (lida em 23/10/2026).

A prévia agora distingue a expressão documentada `0 + texto_numérico` da concatenação de JavaScript. Texto não numérico fica não resolvido; não se transforma silenciosamente em NaN/Infinity. Concatenação de string com inteiro permanece; float fracionário não é convertido automaticamente em texto. Soma de booleanos produz número.

`test/type-conversion.test.js` executa a cadeia de comparações da página para float 6.7: há sete condições verdadeiras (`> 0` até `> 6`), apesar da prosa mencionar seis. O Studio preserva a matemática da expressão, sem ajustar a saída para corresponder à inconsistência da prosa.

A página registra que `#str * 1`/`#str * #float` deixaram de funcionar a partir de alguma versão não identificada. O caminho antigo continua disponível no interpretador legado até comparação com a versão-alvo; não há comprovação de comportamento por versão. Também não há metadado suficiente para distinguir literal 1.0 de inteiro 1 depois de JSON.parse. Esses pontos continuam pendentes; não declarar conversão universal validada no Minecraft.

Provas executadas: artifacts/v08-type-conversion-test.log e artifacts/v08-type-conversion-ui.log. A GUI demonstrou mensagem simulada → remoção de prefixo → número → label/progresso para 75, 25 e 100; exportou e reabriu os bindings, sem serializar valores de cenário.
