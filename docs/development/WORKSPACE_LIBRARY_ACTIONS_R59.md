# R62 entregue — verificações do artefato concluídas

Build interna0.7.14-beta.3 R62: artifacts/internal-2026-10-29-r62/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe (118309185bytes). SHA256 bdc38200e4705f4e4b7c69cab331f29308cd68b551305a40733c125f709b46e4. ASAR152422c6a78bca8b4cd961b2d26466e2cbbd822b4f33435bcbec7405cf3213b9,273entradas/49arquivos conferidos contra a fonte. R61 é candidato intermediário não entregue. R59/R60 preservados.

PASS no artefato win-unpacked do mesmo ASAR: tutorial entrada/saída (aplicar conexões visualmente,2ciclos,critérios e restauração do documento), Monaco (sugestão automática looping e false), importação da pasta instalada por worker/cache (206UIs/4123imagens,hash original preservado) e pesquisa na Home. PASS no PORTABLE: parâmetros de estados,Undo/Redo,índice de variáveis e workspace de animações. Capturas reais do pacote inspecionadas: artifacts/v08-r62-installed-library.png, v08-r62-home-installed-ui.png, v08-r62-transitions-tutorial.png, v08-r62-schema-completion.png. Não usar screenshots de mocks como evidência de recursos importados.

Logs: artifacts/v08-r62-packaged-installed-library-ui.log, v08-r62-packaged-tutorial-ui.log, v08-r62-packaged-schema-ui.log, v08-r62-portable-ui.log e v08-r62-asar-verification.json. Suíte final547:546PASS/1SKIP/0FAIL,37,17s; Vite31,04s PASS. Textos Discord preparados em docs/builds/R62_DISCORD.pt-BR.md e R62_DISCORD.en.md; nenhum envio externo.

Assinatura Authenticode NotSigned; reputação SmartScreen não avaliada. Nenhuma proteção do Windows alterada. Não é0.8 final: ciclo nativo BetterDogs/toggles/fechar-reabrir/creative permanece aberto. Nenhum pack original modificado. Biblioteca Vanilla minimalista marcada Testado, não Validado. Nova referência de esquemas e tutorial integral permanecem Em desenvolvimento. Matriz e auditoria atualizadas, gate0.8 reprovado sem erros de rastreabilidade.

Próxima ação: continuar ACT-011 (quarto exercício) e ACT-016/transições nativas; conferir jogo disponível antes de reproduzir o ciclo BetterDogs e nunca aplicar candidato sem evidência. Depois continuar restante dos996requisitos, mantendo P0 e recursos existentes. Não desligar nem marcar objetivo completo.

---

# R62 em verificação — biblioteca minimalista, sugestões e exercício prático

Continuado do checkout existente, preservando todos os módulos e packs. R59/R60 entregues permanecem imutáveis. O pacote R61 foi um candidato intermediário não entregue; R62 reúne as mudanças abaixo. Não é release0.8.

Biblioteca Vanilla reformulada com quatro abas verticais por ícone e tooltip: Resumo, Importar, Versões e Mais opções. Cartão da biblioteca ativa, contagens, metadados recolhidos; instalar/verificar por ícones. Pasta/ZIP/URL, versões, ativação, releases, reparo e Main preservados. Cancelar e progresso só durante trabalho. Reabrir durante importação acompanha o mesmo trabalho. Navegação por teclado e layout420/900px testados; light/English conferidos por GUI com transporte simulado. ZIP real passou por worker, ativação, reinício offline sem ZIP original. Pasta local instalada passou com206UIs/4123imagens e hash original preservado. Mock não é evidência de download/reparo remoto; esses endpoints não foram acionados na rede nesta rodada.

Referência enviada DJStompZone/MCBE-JSON-UI-Schemas analisada no commit398d49ba0d94e229e801b22d0e9bbf4bb83deed1:323propriedades,54candidatas ausentes antes. Há campos históricos e grafias suspeitas; não aplicar additionalProperties:false indiscriminadamente. Três campos confirmados em recursos locais foram descritos independentemente e adicionados ao catálogo compartilhado: looping e wait_until_rendered_to_play em flip_book; tts_skip_children em controles. Contextos aninhados não recebem esses campos. Metadados não inventam suporte nativo/default. Monaco GUI PASS sugestão automática e aceitação de false. Biblioteca offline agrupa os campos de flipbook em Animações. Esquemas originais só em artifacts de revisão, não redistribuídos. Detalhes SCHEMA_REFERENCE_REVIEW.md.

Terceiro tutorial de ações agora tem exercício isolado real: dois botões, entrada/saída opostas, painel recortado e quatro ativações em ordem. O aprendiz aplica as duas conexões pelo assistente. Conclusão verifica estrutura atual e eventos posteriores ao início; não termina apenas por abrir diálogos. Retorno ao documento original e reinício do exercício testados. Primeiros dois tutoriais mantidos; quarto continua pendente. Caminho testado: Home → Central de Aprendizado → buscar Ativar e desativar com efeitos → Começar. O teste inicial do pacote R61 falhou porque procurava um item inexistente no menu Ajuda; corrigido para o caminho real da Home, sem recriar ações duplicadas.

O editor Nova conexão preserva offset/alpha do Design e animações opostas em eventos distintos, usa o mesmo attachment do assistente e recusa conflito de mesmo canal/evento. Eventos ignorados não são apresentados como entrada configurada. Testes de3ciclos, Undo/Redo, salvar/reabrir e template/irmão preservados PASS em fonte.

Validação fonte: suíte547total,546PASS,0FAIL,1SKIP (EXE antigo ausente),37,17s. BuildVite PASS31,04s. Unitários dirigidos do catálogo/referência11PASS. GUI fonte: layout da biblioteca, ZIP, pasta instalada, novo tutorial e Monaco PASS. Empacotamento R62/ASAR/testes do próprio artefato ainda em curso: não afirmar estes resultados como validação de pacote até o checkpoint abaixo.

P0 nativo continua aberto: falha humana no reset ao fechar/reabrir BetterDogs, emissões reais do toggle, categorias e adaptação criativo. Não foi aplicado candidato de JSON nem alterado pack original nesta etapa. REA não tem análise nativa ativa; importação integral anterior terminou por memória, não foi reiniciada. Não afirmar correção Minecraft com simulação. test/beacon-photo.js SHA256264f7b9238b70a89393cec0e271bc4567de02c9cdf1e5114b65f3362cc715294 preservado. Matriz996IDs, sem apagar os737originais; auditoria com0erros de metadados e approved:false.

Próxima ação exata: concluir verificação do R62 no executável, capturar e inspecionar imagens reais, gerar textosPT-BR/EN; depois investigar ciclo nativo com jogo disponível e continuar ACT-011/ACT-016 e restante da matriz. Não desligar nem declarar objetivo completo.

---

# Pós-R60 — conexões de animação preservam transições e geometria

Implementado somente em fonte, ainda NÃO incluído no R60 distribuído. O editor Nova conexão ainda usava animationAttachmentProperties, substituindo offset/alpha base e removendo outros anims do mesmo canal. Agora usa o mesmo eventAnimationAttachmentProperties do assistente de ações: mantém geometria do Design, animações de eventos distintos e recusa conflito do mesmo evento/propriedade. Não há segundo motor nem nova metadata no JSON.

connectionEvents ignora mapeamentos ignored:true/expressão verdadeira, mantém resolução de parâmetros/herança e admite confirmação focused de button.menu_ok. A interface diz eventos de entrada configurados, não afirma emissão nativa comprovada. Classificação de animação informa execução Minecraft pendente. Herança já aparecia resolvida em Scene.raw: o teste inicial que supunha raw local foi corrigido para conferir a instância no documento. Não foi necessário mudar o resolvedor.

23 testes dirigidos PASS; suíte542:541PASS,0FAIL,1SKIP. Build Vite PASS35,91s. GUI Nova conexão PASS: mantém offset [40,0] e animação de fechamento anterior, adiciona abertura, percorre três ciclos de abrir/fechar no preview, Undo/Redo exatos, salvar/reabrir, preservando template e irmão. Teste antes usava botão antigo removido; adaptado ao controle real Conectar controle a outro elemento em Interações e dados, sem reintroduzir UI duplicada. Regressão button-animation-connection-ui PASS com dois documentos e três cliques físicos repetidos por documento, sem alterar JSON da simulação. Logs artifacts/v08-r61-event-connection-unit.log, v08-r61-unit.log, v08-r61-connections-ui.log, v08-r61-button-animation-connection-ui.log e v08-r61-build.log. Captura de fonte inspecionada: v08-r61-connection-transitions.png; não apresentar como captura de uma nova build.

REA binary_session confirmou open:false/cleanup_pending:false. Ghidra disponível; Hopper não suporta Windows, IDA/Kuna não configurados. Não existe trabalho nativo ainda rodando nem evidência nova de semântica do reset; importação integral anterior terminou por memória e não foi reiniciada. Fonte local de recursos não equivale ao executável. Falha humana de fechar/reabrir no Minecraft e variante criativo continuam abertas.

Próxima ação: validar no jogo os ciclos do painel/categorias quando houver janela disponível, sem aplicar candidato Better Dogs às cegas; concluir fluxo visual e tutoriais. Para próxima build, verificar pacote e gerar capturas reais/PT-BR/EN próprios. R60 permanece imutável; matriz integral e gate0.8 abertos. test/beacon-photo.js hash original preservado. Sem desligamento.

---

# Build interna R60 — pacote e validações

R60: artifacts/internal-2026-10-29-r60/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe, 118.302.488 bytes, SHA256 9af0d05014c979cef8b90485f32b4bd623f5df870d83a25274af32afd79dc985. ASAR 7acbae3eb880eb0c7b68078b63e81a471f7a77320ca45410b7eb2cfbafd57137; 273 entradas; 49 arquivos/dist verificados, incluindo brarchive.cjs/vanilla-worker.cjs/vanilla-library.cjs. Authenticode NotSigned, sem avaliação de reputação ou alteração de proteções. R59 preservada.

Correção concreta: escolher Sem evento extra de reset em Reproduzir por evento agora passa uma escolha explícita (null) ao plano, removendo reset_event somente da entrada da cópia local; omissão preserva política importada; outros segmentos/definições compartilhadas permanecem intactos. Antes, o select vazio era omitido e o reset reaparecia por fallback. Não equivale à correção nativa de fechar/reabrir. Unit15PASS; GUI fonte e empacotado PASS preservação padrão, remoção explícita, Undo/Redo exatos e salvar/reabrir.

Inclui também importação brarchive sob demanda/deduplicação e marca de proveniência de eventos sintetizados de toggle. Suíte540:539PASS,0FAIL,1SKIP; Vite47,08s PASS. PORTABLE passou texturas por estado/Undo/Redo/variáveis/workspace animações. Win-unpacked (ASAR verificado) passou GUI de reset e importação real somente leitura:206UIs/4.123imagens, hash original preservado. Logs artifacts/v08-r60-{unit,build,package,packaged-ui,packaged-reset-choice-ui,packaged-installed-library-ui}.log e asar-verification.json. test/beacon-photo.js hash original preservado.

Capturas do R60 empacotado inspecionadas: artifacts/v08-r60-installed-library.png, v08-r60-home-installed-ui.png, v08-r60-reset-choice.png. Importação levou54,9s nesse ensaio com perfil vazio. Home ainda usa rótulo genérico fontes dos Samples mesmo para biblioteca importada localmente; melhorar proveniência/textos sem confundir a versão do manifest do RP com a versão do jogo. Layout do seletor de origem da animação ainda pode ser mais compacto. Textos docs/builds/R60_DISCORD.pt-BR.md e R60_DISCORD.en.md prontos; nenhum envio ao Discord.

Computador: consulta atual retornou This War of Mine, ChatGPT, Discord, Steam, Chrome e Explorer; Minecraft ausente, nenhum input efetuado. Falha humana do reset/Better Dogs permanece aberta, candidato NÃO aplicado. Não reiniciar análise Ghidra integral que terminou por memória. Próxima ação: observar Minecraft quando disponível e validar ciclo completo do painel/categorias/creative, investigar reset/fast-forward no escopo real sem inventar eventos; seguir tutoriais e requisitos restantes. Auditoria integral permanece reprovada e objetivo ativo; sem release0.8 ou desligamento.

---

# Pós-R59 — proveniência dos eventos de toggle

Implementado em fonte após R59: eventos de transição que Interactions sintetiza no preview recebem simulatedOnly:true/origin:toggle-state-preview; interactionEventRows conserva essa marca mesmo se o ID parecer nativo. IDs retornados, mapeamentos e comportamento de preview não foram removidos, nem adicionada metadata ao JSON exportado. Isso NÃO prova que o Minecraft emite toggle_on_button/toggle_off_button no clique; conexão de duas transições permanece dependente de validação. Tests antigos renomeados para não chamar configuração de prova de emissão nativa.

21 testes dirigidos PASS. GUI toggle-event-provenance PASS confirma texto somente simulação e receptor da animação; alterna nos dois sentidos, uma invalidação do grafo por mudança de estado e nenhuma análise por frame. Assert inicial que exigia zero invalidações foi corrigido: estado pode alterar binding/ignored, então invalidação única é necessária. GUI toggle-visibility-pick PASS preserva regra AND/Undo/Redo. Suíte537:536PASS,0FAIL,1SKIP; Vite build PASS34,84s. Logs artifacts/v08-r60-toggle-provenance-unit.log, v08-r60-toggle-provenance-ui.log, v08-r60-toggle-visibility-pick-ui.log, v08-r60-unit.log; screenshot v08-r60-toggle-provenance.png. Não empacotado numa nova distribuição.

Computador voltou a listar apenas ChatGPT/Chrome/Aseprite/Explorer em observação posterior; Minecraft não disponível naquele instante. Nenhum clique ou alteração no jogo/Better Dogs. REA importação integral anterior terminou por memória e não foi reiniciada; README6.7 documenta prazo de startup, não foi localizado ajuste público de memória nessa leitura. Evitar variáveis internas inventadas. Recursos instalados brarchive estão acessíveis e analisados como JSON; não equivalem à semântica nativa do reset.

Próxima ação: resolver teste real do painel lateral/fechar-reabrir quando o jogo estiver disponível; investigar emissão de eventos e scoped reset com evidência controlada, preservando IDs de categorias. Completar variante criativo/tamanho e fluxo visual de entrada/saída sem destruir controle. Também validar importação local brarchive na interface e concluir tutoriais Modal/dropdown/pesquisa, Samples/versão e todos os demais requisitos. R59 permanece build distribuída imutável; todos estes itens pós-R59 só vão à próxima build depois de testar e gerar prints/textos PT-BR/EN. Gate0.8 permanece reprovado e objetivo integral ativo.

---

# Build interna R59 — gerada e verificada

Portable: artifacts/internal-2026-10-28-r59/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe.118301676bytes; SHA2567d50ff89d3daef47fc581616f6b8c4c7712821bd6f7b60cf44ee80675a6b0798. ASAR e97aaf1f2268720792fc22fbd5005687058b30351da07fb6dc15cbb47de20320. Verificação de46 arquivos empacotados PASS,272 entradas. Authenticode NotSigned; reputação SmartScreen não avaliada, nenhuma proteção alterada.

Build Vite PASS. Inicialização do PORTABLE e GUI de texturas de estado, Undo/Redo, variáveis e editor integrado de animação PASS (artifacts/v08-r59-packaged-ui.log). Regressões fonte: binding-relation-ui e action-graph-edit-ui PASS; suíte532/531PASS/1SKIP. test/beacon-photo.js SHA original preservado. Auditoria integral continua reprovada, sem release0.8.

Inclui edição seletiva de binding local com proteção de herança e diagnósticos de eventos play/reset/end concorrentes; offsets personalizados começam no Design. NÃO significa que painel lateral/ciclo de reset nativo foram corrigidos: o teste humano anterior falhou e permanece aberto.

Pedidos adicionais de barra de pesquisa, edição Modal Form/dropdown, tutorial principal automático+aulas revisitáveis, Samples/versionamento/Home, reset de fábrica e fonte futura de recursos próprios registrados em LATEST_VISUAL_WORKFLOW_SOURCE.md e ACT-024/025,LIVE-122. Não foram todos implementados nesta build. Foco imediato permanece painel lateral de inventário/crafting e integração real das ações, depois demais critérios integrais.

---

# R59 — retomada, vínculos locais e foco inventário/crafting

Foco humano atual: painel lateral como ui-render.gif, entrada e saída repetíveis sem destruir o controle, adaptação ao criativo, fluxo visual reutilizável e compatibilidade/criação sem código de telas como IntegratedStorage1.2.8. Novos IDs ACT-023/LIVE-121 preservam todos os anteriores. Escopo integral0.8 e P0 continuam abertos.

Implementado em fonte: editar/remover binding local pelo depurador; pesquisa de origem, expressão e destino; usa declaração no documento, não Scene.raw resolvido. Herança/dinâmico e nomes ambíguos não são copiados silenciosamente. Guarda de revisão e Undo/Redo. GUI encontrou e permitiu corrigir falha de identificação de binding herdado. Novo diagnóstico para play_event=reset_event e end_event=play_event; não altera eventos importados. OreUI_API_RP inventory_screen.json contém esse padrão repetido em animações das categorias: evidência de configuração concorrente, não prova isolada da causa nativa.

Testes: binding-relation-ui PASS incluindo edição, remoção seletiva, Undo/Redo exatos, herança protegida e ambiguidade recusada;9 testes dirigidos PASS. Suíte completa532:531PASS,0FAIL,1SKIP(EXE antigo ausente). Logs artifacts/v08-r59-binding-relation-ui.log, v08-r59-binding-relations-unit.log, v08-r59-unit.log. Rebuild/regressão final após diagnóstico será registrado abaixo. Sem EXE/ASAR R59 ainda.

IntegratedStorage: análise somente leitura de24 arquivos UI, nenhum erro sintático; small chest2077 controles e21 avisos; crafting terminal5000/19avisos, terminal5000/9avisos com includeHidden:true. Teto não significa compatibilidade completa: examinar avisos, dados reais e expansão de grids/estados. Relatório com hashes em artifacts/v08-r59-integrated-storage-review.json; reprodutor scripts/review-integrated-storage.mjs. Scripts do BP não foram executados, originais preservados. Exportar render já utiliza Salvar como no Electron para pasta/nome; GIF não comprova eventos nativos.

REA CLI sessão75198 TERMINOU com exit1/resource_constraint/java.lang.OutOfMemoryError; Java21696 não está mais rodando. Evidence integral preservada rea-memory-failure.json no review26-60. Não relançar importação integral sem revisar recursos/estratégia. Nenhuma semântica de reset nativo extraída. Candidato do Better Dogs continua NÃO aplicado. brarchive consultado como ferramenta para arquivos de recursos; não equivale a decompilar lógica nativa. Link https://github.com/bedrock-crustaceans/brarchive/releases/tag/v0.4.0 .

Computador: antes do reinício falhava criação dos assets do kernel. Após reinício, @oai/sky inicializou e list_windows retornou somente ChatGPT e Chrome; nenhuma janela Minecraft disponível naquela observação. Autorização humana de observar o baú permanece; não fingir evidência visual. Nenhum clique no jogo nesta etapa.

Próxima ação: conferir testes/rebuild abaixo; obter observação atual do Minecraft se aberto. Investigar ligação das transições de layout e restaurar ciclo real (não inventar eventos de toggle nem usar visible:false antes da saída). Preservar mapeamentos nativos das categorias e testar modos criativo/sobrevivência/bancada. Não aplicar mudanças ao pack com base apenas no preview. Continuar matriz integral após este foco; sem release0.8/desligamento.

---

# R59 — falha humana do reset, offsets do Design e atualização26.60

O teste humano no Minecraft contradisse a suficiência da correção anterior no Better Dogs: o primeiro clique levou ao centro, mas fechar/reabrir não restaurou a posição inicial e novo clique não repetiu. ACT-021 continua Em desenvolvimento; o teste do Studio não prova reset nativo. Não declarar resolvido. O pack ativo não foi regravado nesta etapa.

Investigação: root_panel resolvido não possui animation_reset_name nem disable_anim_fast_forward; ancestral safezone_screen_matrix possui screen_animation_reset. Samples oficiais v1.26.60.5 mantêm marcador/reset nos controles de animação de tela. Hipótese de escopo documentada em artifacts/v08-r59-26-60-review/reset-target-scope.json. Candidato separado chest_screen.target-reset-candidate.json adiciona marcador/fast-forward somente ao alvo; NÃO aplicado ao pack e NÃO validado. SHA do pack permanece7fa39321ca54ab8ca4455882ed6153c2eb95c2115e9570aee6cb12fcef9a07c3. Não acrescentar eventos arbitrários para mascarar o relato.

REA: skill lida; open_binary identificou Minecraft.Windows.exe, canonical XboxGames, SHA988f6a61403b4381aa41e6c66d64cce441b14e561a9b10f647c2758ef3f2672a. search_strings pelo Ghidra falhou antes da análise: acesso ao componente WindowsApps negado (Win32 5/EACCES). Alvo fechado. Pergunta humana pendente para tentar caminho real XboxGames, sem alterar ACL/proteções. Nenhuma decompilação, execução ou controle do jogo foi realizado. Evidência rea-access-evidence.json no diretório de revisão. Respeitar Escape anterior e não usar controle real sem nova autorização.

Implementado: defaultPoints de offset agora mantém0→0; assistente de movimento usa offset atual nos dois extremos, sem -100 automático. Troca de tipo em faixa nova conserva valor do destino. Editor de animação legado também não impõe screen.enter. Units percentuais/px e espaços válidos são preservados na compilação. Presets direcionais explícitos e demonstrações da biblioteca mantêm movimentos intencionais. Tutorial atualizado: definir deslocamento nos keyframes; validação exige endpoints diferentes e reconhece vínculos tanto em anims quanto em offset. GUI exercita edição física de X, repetição, Undo/Redo e retorno ao documento original.

Atualização instalada: Get-AppxPackage Microsoft.MinecraftUWP=1.26.6005.0. Release oficial dos Samples v1.26.60.5 publicada28/10/2026, commit consultado15701fa9c13923f12662984c32c124327e40e3d3. ui_common/chest novos salvos apenas em artifacts, biblioteca ativa preservada. Comparação estrutural: chest sem diferenças; common adiciona parâmetro de clip_offset do text edit e ajuste do multiline. Changelog oficial confirma metadados ascii_character_height/ascii_character_y_offset/ascii_extended e novos content errors para expressões JSON UI inválidas. Não são propriedades de controle clássico/autocomplete geral. Suporte integral de fonts bitmap/metadados e clip_offset na geometria continua pendente, sem prometer compatibilidade nova. Fonte: https://www.minecraft.net/nb-no/article/minecraft--bedrock-edition-26-60-changelog ; https://github.com/Mojang/bedrock-samples/releases/tag/v1.26.60.5 .

Testes atuais:529unitários,528PASS,0FAIL,1SKIP(EXE antigo ausente); build Vite PASS. Testes dirigidos default Design/tutorial3PASS. GUI action-tutorial PASS após corrigir detecção de vínculo em propriedade; falhas intermediárias do harness: dica minimizada escondia Voltar, dica expandida interceptava Inspector; corrigido fluxo por Minimizar/Expandir reais. Logs artifacts/v08-r59-unit.log, v08-r59-design-default-unit.log, v08-r59-action-tutorial-ui.log. Nenhuma EXE/ASAR R59, release0.8 ou desligamento.

Próxima ação exata: obter evidência nativa do reset no alvo animado e repetir abrir/clicar/fechar/reabrir/clicar; analisar pelo caminho real somente após autorização pendente. Depois integrar diferenças26.60 no render/fontes/diagnósticos e continuar ações/grafo/tutorial completo e matriz integral. Não substituir o objetivo por estes testes parciais.

---

# R59 — revisão do ciclo de reset e regressão final desta etapa

Concluída revisão adicional em fonte: o depurador percorre a cadeia next (com limite/ciclo protegido) e informa destroy_at_end e resettable:false explícito, sem reescrever políticas existentes. O seletor de reset preserva o reset_event de animação importada em vez de substituir pelo primeiro candidato e ignora mapeamentos de saída com ignored:true resolvido. Sem evento declarado não inventa screen.exit.

Validação atual: npm test527 testes,526PASS,0FAIL,1SKIP(EXE antigo ausente). Testes dirigidos de ações/reset/diagnóstico22PASS. Vite build PASS (aviso de chunks maiores que500kB permanece). GUI timeline/evento/reset/fechar-reabrir-repetir/salvar-reabrir/exportar PASS após recompilar; GUI depurador/cache PASS e grafo/edição PASS. Arquivos de evidência artifacts/v08-r59-unit.log, v08-r59-build.log, v08-r59-actions-reset-unit.log e v08-r59-*-ui.log. Nenhuma execução Minecraft nesta etapa; EXE/ASAR R59 não gerados. O JSON Better Dogs já foi atualizado conforme checkpoint abaixo, mas ainda precisa de recarga e teste nativo.

Próxima ação: validação nativa do baú grande com reset após recarregar o pack, quando houver evidência humana/nova autorização de controle real; prosseguir com tutorial completo, edição de bindings no grafo, desempenho amplo e demais critérios da matriz. P0 e gate integral continuam abertos.

---

# R59 — reset de animações, escolha no preview e edição de vínculos

Implementado em fonte: ícone Reproduzir por evento ao lado de Evento de início; escolha física de botão/toggle no preview; mapeamento pressed/focused sem substituir a ação pressed existente. Focused corresponde à confirmação de foco, não ao hover. Assistente de visibilidade permite Marcado/Desmarcado, escolha de destino com Shift para painel pai e composição E com regra existente. Escape cancela sem editar/ativar controles.

Novas faixas e cópias de animações são resettable:true por padrão, preservando false explícito nas animações existentes. O vínculo oferece Evento de fechamento ou reset usando animation_reset_name real dos ancestrais ou eventos de fechamento encontrados na composição; nenhum evento universal é inventado. Motor da prévia respeita reset_event em geometria/pintura, inclusive alpha zero, interrompe loop e permite tocar novamente. destroy_at_end não é revertido por reset. Minecraft ainda não validado.

Better Dogs: pedido humano explícito aplicado APENAS a chest.root_panel_anim_offset no development_resource_packs/better_dogs/ui/chest_screen.json: adicionados resettable:true e reset_event:screen_animation_reset, preservado play_event:button.custom. A composição já possui animation_reset_name:screen_animation_reset. Backup antes/depois e relatório em artifacts/v08-r59-better-dogs-reset/. SHA antes6586d971557a881734cde344ec90413c54a6c7e5fea71cbe69210621fc92cc0a; depois7fa39321ca54ab8ca4455882ed6153c2eb95c2115e9570aee6cb12fcef9a07c3. JSONC e igualdade semântica confirmam somente essas duas adições. Recarregar o pack antes do teste humano abrir → clicar → fechar → reabrir → clicar; não salvar uma aba antiga por cima.

Depurador: corrigir origem com cópia isolada, adicionar vínculo, abrir definição e desvincular escolhendo valor inicial/final; preserva outras instâncias/definições e Undo/Redo. Diagnóstico de animação sem destino nesta composição e competição no mesmo evento/propriedade. IDs compartilhados são informação, não conflito automático. Análise estrutural em cache; eventos apenas atualizam log e pesquisa reutiliza o modelo. Listas grandes ainda são parciais; não é índice completo nem medição ampla de CPU/FPS/RAM.

Evidência: suíte completa523 testes,522PASS,0FAIL,1SKIP(EXE R2 ausente), artifacts/v08-r59-unit.log. Após um novo teste de política de reset,14 testes dirigidos passaram. GUI timeline/evento PASS incluindo fechar/reabrir/tocar, salvar/reabrir/exportar JSON exato; GUI toggle/visibilidade/picker PASS; GUI edição do grafo PASS; depurador/cache PASS. Logs artifacts/v08-r59-timeline-event-ui.log, v08-r59-toggle-visibility-pick-ui.log, v08-r59-action-graph-edit-ui.log. Build Vite PASS antes da tradução final; distribuição R59 EXE/ASAR ainda não gerada. Nenhum controle real do Minecraft neste turno.

Próxima ação: validar o ciclo real no baú grande Better Dogs após recarga quando houver evidência humana ou nova autorização de controle; completar editor de bindings/relações, tutorial A–L, medições amplas e matriz integral. Nenhum gate da0.8 aprovado; sem desligamento e sem release final.

---

# R59 — conexão bidirecional entre ações e timeline

Continuação com progresso verificável do objetivo integral d41d57ce, relido antes de editar. P0 Ações/Eventos permanece Em desenvolvimento; nenhuma build final0.8 ou desligamento autorizado por conclusão parcial.

Implementado: na aba Animação e keyframes do Inspector, ícone Reproduzir por evento abre pesquisa de botão da composição. Conectar especializa a cadeia de animação em cópia local e substitui somente o vínculo selecionado daquele destino, preservando a definição compartilhada, outros destinos e eventos. Não adiciona screen.enter. Preserva formato de referência em offset/alpha quando esse era o vínculo original, evitando deixar uma animação antiga e uma nova disputando a propriedade; vínculos em anims são substituídos seletivamente. Aplicação atômica com guarda de revisão e Undo/Redo.

Caminho inverso: Adicionar ação → Tocar animação → nova animação/preset → ícone Aplicar ação e editar na timeline abre o destino/faixa efetivamente conectados, mantendo a geometria base. Botões são por ícone com tooltip/aria; adicionadas traduções en para o diálogo. Faixas em rascunho precisam primeiro de keyframe aplicado; o diálogo informa a condição e não altera dados ao abrir. Guia atualizado em docs/ACTIONS_TUTORIAL.md. Sem novas propriedades exclusivas do editor no JSON exportado.

Depurador: emissores e nomes de view são indexados separadamente (até10000controles, ou o limite solicitado se maior) do limite padrão2000relações de destino. Um botão posterior ao recorte visual não causa mais o aviso falso de emissor ausente de um destino anterior. Composições maiores continuam declaradas parciais; falta paginação/índice incremental completo do grafo. Não confundir emissor resolvido no Studio com execução Minecraft validada.

Evidência: test/timeline-event-connection-ui.js PASS nos dois caminhos físicos, origem/destino corretos, definição compartilhada e outro destino preservados, uma transação Undo/Redo, duas ativações simuladas e offset40 em0.5s. Salvar/reabrir e menu Arquivo → Exportar UI e dependências para pasta preservaram o JSON exato, sem valores da simulação. Log artifacts/v08-r59-timeline-event-ui.log; capturas timeline-event.png e action-to-timeline.png no mesmo prefixo. Falha intermediária de exportação: o teste não avançava na confirmação Compatibilidade da exportação; adaptado para percorrer o fluxo real,0erros/0avisos na UI de teste. Não foi necessário alterar exportador.

Regressão:517unitários,516PASS,0FAIL,1SKIP(EXE R2 antigo ausente); build Vite PASS. Regressão GUI de cadeia de animações e clique repetido PASS; tutorial e depurador novamente executados, resultados nos logs R59. Nenhuma validação Minecraft desta conexão nova. EXE/ASAR R59 ainda não gerados. Correção anterior do baú grande Better Dogs continua aguardando teste nativo após recarga, sem regravar o pack neste turno.

Próxima ação: completar edição/criação de vínculos pelo grafo e diagnósticos de animações sem destino/conflitos de IDs, ampliar as aulas até criação/desenho/keyframes/exportação e medir desempenho nos cenários exigidos. Validar os casos A–L no Minecraft quando houver autorização de controle real ou evidência humana. Preservar restrição após Escape. Não reinterpretar resultados do Studio como prova nativa. Demais pendências de fidelidade, versão/atualização de Samples e matriz integral permanecem.

---

# R59 — ações, biblioteca e correção do evento no baú (fonte, sem nova distribuição)

P0 humano vigente: Editor de Ações e Eventos + Integração com Animações + Tutorial Prático. Fonte integral em ACTIONS_EVENTS_SOURCE.md; não abandona workspace/fidelidade/In Game nem o gate integral da 0.8. Checkout anterior preservado.

Ações: novos vínculos em anims preservam geometria base e eventos opostos; concorrência no mesmo evento/propriedade é recusada. Assistente com movimento/fade, destinos pesquisáveis e duração; exercícios de botão/animação repetida e toggle/visibilidade em cópias temporárias. Ajuda → Tutorial de Ações e Animações / Exemplos de interações. Ferramentas → Depurar interações mostra relações e eventos reais da simulação, seleção, teste e desvínculo com Undo. Não é log do Minecraft. Grafo limitado a 2000 controles por padrão; listas maiores são declaradas parciais e podem omitir emissores posteriores. Integração completa da timeline, edição de todas as relações, ações múltiplas, validação nativa dos toggles e critérios A–L continuam abertos.

Biblioteca: # agrupados em Bindings, tipos/curvas em Animações, alpha interativo, nove âncoras, Action Form com ilustração não nativa sem dependências ausentes, tamanho de canvas correto e texturas locais dos Samples quando disponíveis. Exemplos podem abrir cópias no editor. Persistem exemplos sem demonstração significativa e revisão visual integral. Camadas 3D têm inversão padrão X/Y; preferências explícitas preservadas. Home tem UIs vanilla com pesquisa limitada por página após Samples instalados. Renomeação estrutural F2 revisada e Undo/Redo entre arquivos presente em fonte.

Resize do workspace: reproduzido Inspector fora da janela antes da correção; ajustadas larguras ao redimensionar e posição real dos separadores após transições; blur/lost capture limpa arraste. GUI 1500/960/760/1500 PASS, sem sobreposição e preservando área central. Isso não resolve nem prova a fidelidade da escala lógica/GUI automática do Minecraft em janelas estreitas; investigar comparando a mesma composição, perfil e resolução.

Relato humano: botão no baú Better Dogs não executou animação. Arquivo real development_resource_packs/better_dogs/ui/chest_screen.json tinha botão elemento emitindo button.custom, enquanto root_panel_anim_offset esperava button.menu_ok. Vínculo offset @chest.root_panel_anim_offset já existia, somente no large_chest_screen. Alterado APENAS root_panel_anim_offset.play_event para button.custom com backup e guarda SHA. Antes:6eeed655a32b021d36223c46a33dbff1d71e9646da262af21260d60c5a6c0f8c; depois:6586d971557a881734cde344ec90413c54a6c7e5fea71cbe69210621fc92cc0a. Backup/candidato/relatório em artifacts/v08-r59-better-dogs-chest/. Resolução com181documentos Samples e3206controles: antes0receptores/depois1receptor root_panel e emissor elemento. Minecraft ainda NÃO validado. Depurador agora explica os eventos divergentes sem inferir erro de handlers externos.

Testes fonte:515unitários,514PASS,0FAIL,1SKIP(EXE R2 antigo ausente). GUI PASS: F2 entre arquivos/UndoRedo; biblioteca organizada/alpha/âncoras/textura local/exemplo editável; regressão integral da biblioteca; tutorial prático botão e toggle; cadeia de animações/repetição/salvar/reabrir; depurador/eventos/desvínculo/Undo/sem reconstrução por frame; camadas3D e preferências; Home vanilla; limites e separadores do workspace. Logs artifacts/v08-r59-*.log. Build Vite PASS. Não há EXE R59 nem verificação ASAR R59; R58 continua a distribuição anterior. Beacon permanece protegido. Sem push remoto, sem desligamento, sem execução de scripts de add-ons.

Próxima ação exata: validar o evento corrigido no Minecraft com pack recarregado, especificamente large_chest_screen, sem salvar por cima com uma aba antiga; observar repetição do clique. Sem controle real do computador após Escape sem nova autorização. Depois completar diagnóstico/edição dos vínculos e integração bidirecional da timeline/tutorial A–L, comparar viewport nativo e demais pendências. Samples automáticos e aviso de versão instalada do Bedrock ainda não implementados (LIVE-115/116). Não declarar a0.8 concluída nem gerar release final.

---

# R59 — biblioteca e editor de ações (em desenvolvimento)

Prioridade humana atual: P0 — Editor de Ações e Eventos + Integração com Animações + Tutorial Prático. Origem integral: ACTIONS_EVENTS_SOURCE.md; anexo adicional 200fcdbe repete a missão. Demais requisitos, P0 workspace/fidelidade e gate integral da 0.8 preservados. Não considerar a missão concluída antes da validação nativa e dos testes A–L.

Biblioteca: bindings # em Bindings / Propriedades de runtime; valores observados em property_bag indicam origem explícita. Tipos e curvas agrupados em Animações, com introduções. IDs existentes de propriedades preservados. Alpha possui slider próprio e reset; âncoras possuem nove botões com estado acessível. Layout do laboratório respeita o tamanho do exemplo e mantém margem nas demonstrações de âncora. Action Form não depende dos templates ausentes para sua ilustração: três opções locais, identificadas como ilustração, sem prometer factory nativa. Texturas dos Samples/packs locais são carregadas pelo Resources existente; ilustração gerada é alternativa quando ausentes, não redistribuição de arquivos Mojang. Exemplos adicionais de fade-in/out e toggle-visibilidade podem abrir cópias temporárias no editor.

Ações: vínculos novos em anims preservam geometria base e ações de outros eventos. Mesmo evento/propriedade concorrente é recusado com explicação. Presets movimento/fade com duração, pesquisa de destino e classificação explícita. Toggle on/off continua dependente de contexto, sem alegação de emissão nativa comprovada. Não há screen.enter automático nas novas conexões. Quatro módulos didáticos, dois exercícios que verificam conexão real no JSON e repetição/estado, em documento temporário separado. Ajuda / Tutorial de Ações e Animações; Ajuda / Exemplos de interações; ajuda contextual no assistente.

Pedido adicional: visualizador 3D com inversão X/Y ativada por padrão, preservando escolhas já salvas. Pedido novo de monitorar versão instalada do Bedrock e atualizar Samples automaticamente registrado separadamente; ainda não implementado. Verificador manual de Samples já existe, mas isso não satisfaz atualização automática nem informa sozinho a versão estável do jogo.

R59 também contém a renomeação estrutural F2 iniciada antes desta repriorização: revisão entre arquivos, transação Undo/Redo, namespace/definição/alias e bloqueio de ambiguidades/parâmetros sem contrato. Testes dirigidos anteriores passaram; validar regressão desta árvore antes de build. Sem push remoto, sem mudanças em packs/mundos e sem desligamento.

Evidências em andamento nos artifacts/v08-r59-*.log. Minecraft não executado; percentuais/Server Form, fidelidade, performance integral, grafo/depurador de ações, timeline nos dois sentidos, todas as aulas e todos os critérios A–L continuam pendentes. Nenhuma build R59 gerada nesta etapa.
