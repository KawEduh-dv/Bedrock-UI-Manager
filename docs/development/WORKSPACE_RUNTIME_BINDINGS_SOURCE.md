# Pedidos humanos —26/10/2026

Binding do power_fnaf dentro de server_form retorna caminho de textura e não aparece. Conferir origem/resultados/arquivo real; não alterar o pack original. Referência humana: https://wiki.bedrock.dev/json-ui/type-conversion e anexo .codex/attachments/111ac0f4-de8f-4edd-95e3-2c70e0d0d82d/Texto colado.txt, lido integralmente. O anexo descreve 0 + texto, diferenças de conversão por versão, concatenação, limitações de float e booleanos.

Esclarecimento humano: os zeros à esquerda no começo do label desaparecem quando o label recebe binding/expressão. Resposta explícita: “Recebe um binding/expressão”. Não aplicar essa regra a caminhos de arquivo nem modificar labels literais sem evidência. Preservar texto do binding para outros consumidores. Evidência nativa adicional por versão ainda pendente.

Também encontrado no motor: %.Ns usava UTF-16 slice em vez do orçamento de bytes documentado em https://wiki.bedrock.dev/json-ui/json-ui-intro#string-formatting. Tratar texto Unicode com limites completos, conservando códigos§ antes do desenho. A página tem limites/imprecisões em exemplos de padding e emojis; esta etapa não anuncia suporte a todos os formatos nem comprovação nativa de astral/surrogates.
