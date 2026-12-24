# Ciclo REA inicial — resultado

Pergunta: quais diferenças do preview atual são reproduzíveis sem inferir comportamento nativo a partir de strings?

Ferramenta REA: binary_session confirmou6.7.0/skill42 e provedores nativos indisponíveis; inspect_pe_resources no cohtml.WindowsDesktop.dll devolveu ev_3d010f21927c1f3875ef836a0260217f752511db35048792304e21ddae47bd19. Conteúdo é inventário PE, não equivalência de renderização. Arquivo identificado por SHA2569ad9a26235c016e55fe68800cb3d00843a83840f9683cc478a2a6079d59b4669. Evidência integral em REA_EVIDENCE.json; resultado igual reutiliza identidade anterior.

Fontes públicas: https://wiki.bedrock.dev/json-ui/json-ui-documentation e https://wiki.bedrock.dev/json-ui/json-ui-intro . Wiki enumera tiledx/y e ignored; não esclarece sozinha todos os tempos de once. Samples/arquivos atuais e inspeção do próprio código complementam, não substituem observação no Minecraft.

Conclusão1: once mudaA→B entre invocações do resolvedor. Confiança alta sobre Studio; semântica nativa desconhecida. Nenhuma exceção/cache especulativo introduzido.

Conclusão2: tiledx/y repetia ambos os eixos. Correção geral imageRepeat/tiledImagePoint compartilhada com seleção. Pixels reais e hit test demonstram efeito; confiança alta sobre correção ao contrato por eixo, sem validação nova na engine. UV+tiled/tiled_scale/canto não repetido e precedência nativa ainda investigar.

Conclusão3: binding ignored era aplicado. Agora literal/variável true desativa a linha; fast path recusa mudança no flag dependente de texto. Confiança alta local/documental; lifecycle completo e escopos avançados ainda abertos.

Conclusão4: proporção implícita pintava só o centro, mas seleção aceitava margem vazia. Agora hit test usa a mesma geometria e recusa margem. Preservados nine-slice e editor estrutural. Nenhuma mudança de significado no JSON/exportação.

Código modificado: src/image-fit.js,src/renderer.js,src/reactive.js,src/text-scene-update.js. Novo núcleo/CLI de comparação e testes. Nenhum original Minecraft/pack/mundo foi editado, nenhum script de add-on executado, nenhuma DLL/resource proprietária adicionada ao executável. test/beacon-photo.js continua sem diff.

Impacto: imagens herdadas e packs desconhecidos; bindings ignorados em qualquer Screen; base comparativa reutilizável. Não valida Furnace title, RaidUi+ no jogo, todas as interações ou toda0.8. Spring já tinha aviso explícito antes deste ciclo e não foi alterado.
