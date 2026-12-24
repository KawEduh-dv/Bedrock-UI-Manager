# Revisão da referência MCBE JSON UI Schemas — 29/10/2026

Referência enviada pelo usuário: https://github.com/DJStompZone/MCBE-JSON-UI-Schemas . Revisão fixada no commit `398d49ba0d94e229e801b22d0e9bbf4bb83deed1`. O README também aponta para o projeto Bugrock de KalmeMarq. Não é documentação oficial da Mojang nem uma matriz de suporte da versão instalada.

O arquivo ui.schema.json é JSONC: comentários são aceitos para análise. Contém 323 propriedades no objeto ui_control, das quais 54 estavam ausentes em propertyHelp antes desta revisão. Ausência no catálogo não significa suporte atual nem defeito do motor. Há campos explicitamente históricos (0.16, 1.8, 0.16–1.1), nomes com espaço final e grafias como focus_nagivation. Não importar indiscriminadamente additionalProperties:false para acusar erros no editor. A API do GitHub não declarou uma licença; não redistribuímos os arquivos do esquema no aplicativo.

## Integração factual inicial

Descrições próprias e metadados em src/supplemental-ui-catalog.js, integrados ao autocomplete compartilhado e ao hover:

- looping e wait_until_rendered_to_play: somente no contexto flip_book. Confirmados em play.anim_realms_stories_icon, play_screen.json.
- tts_skip_children: propriedade de controle, fora de bindings e animações. Confirmada em sidebar_navigation.json.

A conferência lê os membros do arquivo original C:/XboxGames/Minecraft for Windows/Content/data/resource_packs/vanilla/__brarchive/ui.brarchive, sem alterá-lo. Ocorrências em arquivos não provam execução nativa. Compatibilidade permanece unknown; nenhum default de engine foi inventado. Não há mudança no JSON dos packs nem implementação automática de novos comportamentos no renderer.

## Evidências e continuidade

artifacts/schema-reference-review/comparison.json registra as 54 lacunas anteriores; installed-occurrences.json contém somente candidatos por ocorrência textual, não declarações validadas. Esses arquivos servem à investigação, não alimentam os diagnósticos automaticamente. test/supplemental-ui-catalog.test.js confere contexto, exclusão de bindings, snippets booleanos e proveniência.

Próximo: analisar estruturalmente os demais candidatos e diferenciar declaração, propriedade, parâmetro e chave comum; confrontar versão e evidência nativa antes de ampliar o catálogo. Não substituir a base Wiki já existente nem apresentar esta revisão como cobertura integral do esquema.
