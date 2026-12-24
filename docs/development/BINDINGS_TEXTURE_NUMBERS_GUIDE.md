# Textura por binding e números no label

No seu server_form atual, o binding #minute_texture resolve, mas monta textures/ui/generator/clock/minute/minute1. A imagem encontrada no pack está em textures/generator/clock/minute/minute1.png. Isso é uma diferença de pasta. O Studio agora informa o caminho calculado e sugere imagens com o mesmo nome, sem aplicar outra imagem silenciosamente. Nenhum arquivo original foi editado.

Para o exemplo com Time:06:10, o recorte de13bytes produz §eTime: 06:1 e o de12bytes produz §eTime: 06:. A diferença é1. Com o prefixo da pasta correta, o resultado é textures/generator/clock/minute/minute1. Só existe minute1 nesse diretório local; testar outros minutos requer as imagens correspondentes, não apenas mudar o binding.

No controle image, texture deve apontar ao destino do binding (por exemplo #minute_texture). Na lista de bindings view, a origem pode montar a string e o destino guarda o resultado. Uma forma explícita é ('textures/generator/clock/minute/minute' + (#minute - #minute_variable)). Confirme o arquivo real nas fontes de imagens. Um binding que retorna texto não cria o PNG.

Para conversão numérica, (0 + #valor) transforma o texto06 em6; um literal numérico06 dentro de expressão também vale6. JSON numérico06 fora de uma expressão não é JSON válido. O texto literal "06" continua sendo texto. No label alimentado por binding/expressão, um resultado inteiro em texto com zeros à esquerda agora é apresentado sem esses zeros, conforme o relato humano. A variável de origem é preservada para caminhos que precisem de minute06. Frases como Time:06:00 e caminhos de textura não são normalizados. Labels literais não mudam. Confirmação nativa detalhada por versão continua pendente.

Em Ajuda → Biblioteca de referência offline, busque Texto 06 e número 6 ou Binding que escolhe textura. Os campos de teste mudam apenas a demonstração. O segundo exemplo usa uma textura gerada para o laboratório; não é um recurso exportável de seu pack. Restaurar exemplo recupera campos e preview. Os projetos reais permanecem intactos.

Precisões %.Ns contam bytes, segundo https://wiki.bedrock.dev/json-ui/json-ui-intro#string-formatting. § e acentos ocupam mais de1byte. O Studio omite um glifo que não caiba inteiro. Outros formatos ainda não verificados permanecem sem avaliação. Conversões: https://wiki.bedrock.dev/json-ui/type-conversion . Nem toda coerção se aplica a qualquer operação/tipo; versões podem diferir.
