# R52 — vírgulas finais e campos numéricos de animação

Pedido humano: captura de27/10 mostra vírgula após segundo100% antes de fechar size; questiona ausência de diagnóstico. O parser de autoria aceita JSONC (comentários/vírgulas finais) de propósito. Acrescentado aviso por vírgula final em objeto ou lista, token exato, linha/coluna e Quick Fix individual com guarda de revisão. Não invalidar a prévia tolerante nem afirmar rejeição nativa sem teste. Strings contendo ,] ou ,} e separadores normais não geram aviso. Comentários entre vírgula e fechamento são reconhecidos estruturalmente pelo scanner.

Campos numéricos do Inspector de keyframes agora mostram até6casas em repouso e valor exato no título/foco (seleção integral). Somente apresentação: valor pequeno que seria arredondado a zero permanece completo; foco/blur sem digitação não grava nem adiciona Undo. Digitação explícita preserva todas as casas. Não aplicado ainda a todos os campos do app.

Falhas recuperadas: formatação no blur/na microtask de change alterava o valor antes do handler; removida. Restauração de precisão no foco mudava seleção, fazendo fill concatenar; foco agora seleciona número inteiro. GUI final prova edição19.123456789 sem truncar, fonte/Undo intactos no foco sem editar e Undo exato. Logs de tentativas permanecem em artifacts/v08-r52-numeric-events-ui.log e numeric-debug-ui.log; não são resultado aprovado.

Unitários:492total,491PASS,0FAIL,1SKIP(EXER2ausente). GUI fonte: numeric, comma-monaco, composite e properties PASS. Conteúdo empacotado:271entradas/45arquivos porhash. ASAR e launcher: conferir logs finais v08-r52-asar-comma-ui.log, v08-r52-asar-numeric-ui.log e v08-r52-portable-smoke-ui.log; apenas PASS comprova conclusão de cada teste.

Portátil interno0.7.14-beta.3 R52:118268866bytes;SHA25622f4c527bb3d2bf1b4227aed4d842ebe3c9025c8598d473750d27f20fc774a65. ASAR11639e4862ef3822b73dc4b0ac407149e1761a4e518897e3a648e9f9a4ab0a97. NotSigned; não há novo scan/reputação. Nenhum upload/web alterado, nenhum pack/mundo original alterado.0.8 não concluída e meta ativa.

Próxima ação: perfil real do tremor fullscreen/transições e edição prolongada; demais campos numéricos, cenários e fidelidade permanecem P0. Comparação Minecraft ainda exigida. REA Minecraft EPERM anterior permanece sem bypass. Último uso consultado41%restantes5h/13%semana, renovar antes da política humana estritamenteabaixo9%; não tratar metadado de desligamento antigo como processo atual.
