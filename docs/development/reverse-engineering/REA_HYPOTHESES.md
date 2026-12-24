# Hipóteses e lacunas

Estados: Observado → Hipótese → Reproduzido → Comparado → Implementado → Validado. Comparação do próprio Studio não equivale a comparação Minecraft. Nenhum item foi marcado Validado nativo neste ciclo.

- H001 once: Reproduzido apenas no resolvedor Studio: entradaA→B produzA→B. Falta estabelecer criação, ausência de valor inicial, visibilidade, destruição, reabertura, coleção e escopo no jogo. Wiki enumera once, mas não determina sozinha o ciclo completo. Nenhuma mudança especulativa de cache realizada.
- H002 tiled x/y: diferença reproduzida no ASAR r15 e corrigida com repeat-x/repeat-y, alpha hit test e nomes/namespace alternativos. Base documental: https://wiki.bedrock.dev/json-ui/json-ui-documentation . Tamanho/posição do eixo não repetido, tiled_scale, UV+tiled e precedência nativa de nine-slice ainda comparar no Minecraft.
- H003 binding ignored: r15 aplica texto blocked apesar de ignored=true; corrigido literal/variável no resolvedor geral. Testes locais e documentação, sem teste novo no Minecraft.
- H004 contain: r15 aceita clique na margem não pintada da imagem com proporção implícita; r16 fonte rejeita. Testado contra pixels reais. Não é mudança de geometria/exportação.
- H005 fonte/spring/foco: inventário ou fonte parcial não confirma métricas/curva/estado nativos; continuam abertos.
