# Auditoria por subsistema

Gerado por `scripts/revisao-relatorio.mjs` a partir de `auditoria-bruta.json`.
As referências de linha são de antes do commit de formatação; procure pelos nomes de função.

## Integridade de dados e exportação (chave dados; prompt, seções 11 e 16; fluxos F, G e H)

O núcleo de preservação é bom. O editor altera texto por patch, e 205 JSON de UI dos samples passaram em abrir, editar, salvar e fechar com uma única diferença semântica, comentários e CRLF intactos.
O ciclo real Abrir pack, Editar, Salvar, Reabrir, Exportar pasta, Exportar MCPACK, Reimportar e Comparar em hud, inventory, start, chest e store_common manteve 2.714 arquivos, só com as 2 mudanças esperadas por arquivo. Na exportação para pasta, _ui_defs.json perde o comentário.
Falha de escrita simulada em cada etapa deixa o disco intacto, a aba suja e nenhum .tmp.
Há 4 P0:
1) Arquivo não UTF-8 é destruído por Ctrl+S sem edição ou por exportação, e o 2º salvar apaga o .bak.
2) Reabrir um arquivo em conflito libera a sobrescrita silenciosa da versão externa.
3) Fechar a janela perde textura pintada e .lang sem perguntar.
4) MCPACK importado, Ctrl+S e Exportar ZIP gera pack sem a edição e informa sucesso.
P1: vanilla editado não exporta; sem pack ou vanilla, abrir JSON dá erro interno e o Inspector quebra (nesta máquina ocorre sempre); JSON inválido mostra diagnósticos do documento anterior; queda do renderer prende o app; digitar aspas no Monaco corrompe o JSON; ZIP sem prefixo ui/ e sem manifest; pasta exporta JSON inválido de outra aba.
Nada rastreado foi alterado; "pnpm build" não rodou. Scripts e capturas estão em artifacts/audit/dados. A fixture foi apagada; recrie com make-fixture.mjs.

### Perguntas em aberto

- Ctrl+S deve gravar JSON inválido sem aviso? Hoje grava (Salvo em) e o pack fica quebrado até corrigir; é decisão de produto.
- Arquivo não UTF-8: converter para UTF-8 com confirmação ou abrir sempre somente leitura? A correção de DADOS-01 depende disso.
- Comportamento do Minecraft com BOM e com chaves duplicadas não foi validado, porque o jogo não pôde ser aberto.
- Disco cheio e bloqueio real de arquivo não foram reproduzidos: ENOSPC foi injetado, e o bloqueio por PowerShell não pegou a tempo. Pastas em OneDrive podem gerar EPERM no rename, e não há nova tentativa.
- Limite real de memória da sessão longa: em s23 o renderer caiu perto do limite de 585 s da rodada com exit 143, o que indica encerramento externo, não falta de memória.
- Cota do localStorage não foi atingida com 11,5 milhões de caracteres; o aviso de falta de espaço não foi visto em execução.
- Colar, Agrupar, Desagrupar e Reordenar não foram executados: a perda de comentário foi inferida do código, pelo mesmo caminho de Duplicar.

## Texturas, recursos e editor externo (seções 6.1 e 6.2; fluxo D)

Tudo foi executado no app real (Electron + Playwright) com um editor falso .exe compilado de verdade. Scripts e capturas estão em artifacts/audit/texturas/.
O carregamento básico funciona: PNG, TGA, JPG, caminhos com acento e espaço, troca de modos, In Game, orçamento de cache, ZIP, persistência após reabrir.
O sintoma "textura some" foi reproduzido por 3 causas: abas de projetos diferentes (só existe um projeto ativo em Resources), arquivo bloqueado (a imagem cai e não volta) e renomeação/exclusão sem reindexação.
A invalidação é o ponto mais frágil. O cache usa a string crua da referência, mas a limpeza usa a chave normalizada, e a vigilância cobre só o grafo do documento ativo no último prepare.
Por isso ficam obsoletos: referências com .png (17 nos samples oficiais), edições feitas com a aba em outro documento, texturas recém-aplicadas e sidecars .json.
Arquivo novo criado fora do app nunca aparece: é preciso usar Abrir pasta, e nem reabrir por Recentes faz nova varredura. Reiniciar não é necessário, mas o usuário não tem aviso nem botão de recarregar.
Duas gravações seguidas perdem a segunda: 6 de 20 rodadas com 300 controles e 15 de 24 com 2500. São 2 mecanismos distintos, ambos isolados por medição.
O editor externo nunca abre a imagem selecionada, só uma cópia: +2 arquivos por ciclo e referência trocada. Não detecta a gravação, e uma nova cópia pode nascer de bitmap velho, perdendo a última edição.
Risco P0: rascunho de textura não salvo some ao fechar o app, sem aviso.
Limitação: a regra do jogo para extensões iguais não é pública. Nada foi validado no Minecraft (proibido nesta fase).

### Perguntas em aberto

- Qual a regra real do jogo quando há .png e .tga com o mesmo nome no mesmo pack ou em packs diferentes? A documentação pública não define (Microsoft cita só que TGA é preferido; o relato MCPE-188547 não pôde ser lido, conexão recusada). É preciso validar no Minecraft antes de fechar TEX-10.
- O jogo aceita referências com ./, / inicial ou barra invertida? Hoje a prévia aceita e o diagnóstico recusa. A correção de TEX-03 precisa escolher um lado.
- O editor externo deve editar o arquivo do projeto no lugar por padrão, mantendo cópia só para fontes protegidas? A seção 6.2 sugere que sim, mas muda o comportamento hoje documentado em docs/development/TEXTURE_EXTERNAL_GUIDE.md.
- O app deve suportar texture_file_system RawPath e outros valores na prévia, ou só avisar que não suporta?
- A página do relato MCPE-188547 e a validação no jogo ficaram de fora nesta fase. Nenhum resultado aqui foi conferido dentro do Minecraft.
- Editores reais como Aseprite e Paint.NET não foram testados: usei um .exe próprio que reproduz escrita direta, atômica, File.Replace e lock exclusivo.

## Ferramentas de desenho, seleção e viewport (seção 6.5; fluxos B e C)

Com base vanilla carregada, as seis ferramentas funcionam com mouse real: cursor em cruz, prévia sem tocar no JSON, finalização, Esc, captura de ponteiro, zoom, pan, stack e grid. Mover, as 8 alças, undo/redo e salvar/reabrir também passaram.
Sem base vanilla, tudo depois de inserir quebra. Toda seleção lança TypeError, não aparecem alças nem campos no Inspector, e nada move ou redimensiona (DES-01). Este é o estado real deste PC: Documentos aponta para o OneDrive e o perfil não tem base configurada. É a explicação mais provável para a queixa "ferramentas não funcionam". O mesmo erro aparece em 76 de 246 logs de artifacts/ui-baseline. A causa é uma linha em resources.js, e a correção foi validada em runtime.
Riscos principais:
- Desenhar, arrastar, redimensionar, duplicar ou reordenar apaga comentários e formatação do JSON do usuário (DES-02).
- No fluxo B cada desenho vira filho do anterior, gerando panel > image > label > button (DES-03).
- Panel, Grid e Stack desenhados não respondem a clique nem arraste (DES-04).
- Shift proporcional não existe (a matriz de requisitos marca FID-002 como "Testado", o que só vale para Alt), o redimensionar de imagem ignora keep_ratio/fill/tiled, e Alt é capturado pelo In Game temporário.
Fluxo Novo: não quebrou, mudou. #new funciona (botão +, Arquivo > Novo, Início > UI vazia). O botão "button" foi para Ferramentas > Inserção rápida, e test/create-drag-ui.js está obsoleto por três motivos (DES-22).
Não há "Novo pack": o usuário cria uma UI vazia (namespace custom, main 320x200) e salva o JSON. Pelo código, o manifest só é gerado em Exportar UI e dependências para pasta (folder-export.cjs:26, lido, não executado).
Com os samples acessíveis, 9 de 13 testes de interface do subsistema passaram. Das 4 falhas, 3 são testes desatualizados e 1 exige o Chrome instalado.

### Perguntas em aberto

- DES-03: drawing a rectangle outside the selected panel should keep that panel as parent or climb to the container under the rectangle? The requirement only says 'quando permitido'.
- DES-04: should single click pick empty containers always, or only while 'Mostrar limites dos controles' is on? The current automated contract only covers double click.
- DES-07: keep Alt as the temporary In Game key (R40 decision) with a hold delay, or move it to another key? Alt+click and Alt+resize depend on this.
- DES-06: which key should disable snapping during resize once Shift becomes proportional? The guide dialog currently documents Shift as free movement.
- Painel de rolagem: the drawn child goes beside scroll_touch/scroll_mouse in a materialized controls list, not into $scrolling_content. Needs in-game confirmation, which this phase forbids.
- textures/ui/white: the Mojang repo has only white.png (White.png returns 404), while vanilla JSON uses textures/ui/White 85 times and the lowercase form once. Whether the 2 px black border appears in game was not confirmed.
- grid_position: the wiki says [row, column], but anvil_screen.json (grid_dimensions [5,1], positions [0..4,0]) shows [column, row]. The code follows vanilla; the wiki text looks wrong.
- Não testado: Desagrupar, rotação em Camadas 3D, salvar sobre referência protegida, e soltar o botão fora da janela depois de perder o foco (move() não verifica event.buttons).

## Layout e renderização (fidelidade, seções 5, 6.6 e 13)

Auditei o app real (Electron) nas 204 telas dos samples a 640x360 e em algumas telas a 320x180, 270x480 e 1280x720, sem nenhum erro de página. Nada foi comparado com o jogo aberto: tudo aqui é preview contra docs, samples e o índice do pacote instalado.
Imagem sem 9-slice: src/image-fit.js já faz "menor lado e centraliza" (contain), e isso funciona no caminho normal. O esticamento relatado NÃO se reproduz no renderer para imagem padrão; ele sobrevive em "Aplicar à textura e ao JSON", que grava a textura esticada (P1).
Samples e wiki sustentam o contain: more-dots 26x6 em 11x11, ícones do pause, e white_background com fill/keep_ratio:false em 40 de 45 usos.
Achado principal: textures/ui/White (85 referências) resolve sem diferenciar caixa para white.png, que tem borda preta de 2 texels e nenhum .json. O preview pinta quadrado central em in_bed, chat e how_to_play. Hipótese: no jogo a referência não acha o arquivo e pinta retângulo liso.
Outros defeitos reproduzidos: "$x|default" aninhado é ignorado (toggle sobre o texto nas configurações), offsets %x/%y (27 formas, 49 usos), rótulos cortados ("Combus"), hotbar coberto por retângulo verde sintético, tiled por eixo, tiled_scale, factory com #collection_length, palavras sem aspas e variables em objeto.
Contagem por script: 279 propriedades e 47.398 usos nos samples; 194 sem leitura no motor (1.472 usos), das quais 42 são visuais (277 usos). binding_collection_prefix (672 usos) também não é lido.
Não houve P0. 18 testes unitários do subsistema passaram, sem cobrir nada disto. Nada rastreado pelo git foi alterado e não rodei build.
Maior risco: várias correções dependem de regra nativa não observada. Preparei a bateria de comparação, ainda não instalada nem executada no jogo: E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/fidelidade/native-battery. Scripts e capturas estão na pasta acima dela.

### Perguntas em aberto

- Falta rodar no jogo a bateria E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/fidelidade/native-battery (injeta no HUD; não instalei nada). Comparar com native-battery-preview-480x270.png. C1/C2/C5/C6 decidem FID-02; A4 decide fill com keep_ratio; L0-L2 decidem FID-05; E1-E7 decidem FID-06 e FID-07; D2-D5 decidem FID-09.
- O que o jogo pinta para textura inexistente? O app usa xadrez magenta; o wiki diz que allow_debug_missing_texture é true por padrão, mas o nome sugere modo de depuração. FID-02 depende dessa resposta.
- A regra de 'somente leitura' permite o que fiz? Li em memória o índice de textures/ui.brarchive e font.brarchive, default8.json, font_metadata.json e contents.json em C:/XboxGames, sem copiar nada para disco e sem abrir o jogo. Se não era permitido, descarte essas evidências de FID-02 e FID-05: os samples sustentam o mesmo sobre white.png.
- Qual é a escala real de font_size small, large, extra_large e medium? Nenhuma fonte consultada informa; a tabela 8/10/16/22 de src/text.js não tem origem verificável.
- A captura nativa do Beacon citada em V0.8_HANDOFF.md não está no repositório. Com ela dá para confirmar o contain em caso real do usuário.
- O Microsoft Learn lista keep_ratio e fill sem padrão (página marcada como assistida por IA) e o wiki lista true e false. Tratei o wiki como melhor fonte, reforçado pelos samples, mas não como prova.

## Inspector e restrições de layout (seções 6.3 e 8)

Testei com mouse e teclado reais no app (dist de 19:59, posterior aos arquivos de src). Scripts, logs e capturas: E:\Claude\Projetos\Bedrock-UI-Manager\artifacts\audit\inspector. Nada rastreado pelo git foi alterado.
O painel funciona para o caso simples: valores literais, herança e Remover override, Undo pelo botão, busca, salvar (campo = motor = arquivo) e arraste em campos type=number (4 px por passo, para ao parar, termina ao soltar).
Riscos principais:
1) Sem base vanilla, o Inspector quebra com TypeError ao selecionar qualquer controle. Aqui isso acontece em todo perfil novo, porque os Documentos do Electron apontam para o OneDrive.
2) Arrastar ou redimensionar no canvas apaga vínculo @animação, $variável, expressão, fill e default, sem aviso, e pode saltar de posição ao soltar.
3) Alt+alça, na sequência natural, abre o In Game em vez de redimensionar (FID-002 consta como Testado).
4) size e offset não têm arraste numérico nem validação: "abc", "" e "12,5" vão para o JSON sem aviso.
5) Resize em filho de stack/grid grava offset indevido.
6) Fonte de botão herdado: a edição vale só no estado hover e multiplica o JSON por 10; Editar $param grava na cópia vanilla protegida, altera todos os botões e não exporta.
Restrições: offset TEM efeito em filho de stack (48 usos nos samples) e em template de grid (2 usos); anchor sem use_child_anchors não tem efeito, e o app aceita a edição calado. O texto do app que diz que o offset move o contêiner é falso. A explicação boa existe, mas fica escondida.
Motor: %x/%y em offset usam o pai, contra a wiki, e termos mistos não são entendidos.

### Perguntas em aberto

- Offset no eixo principal de um stack empurra os irmãos no jogo? O app não empurra. Os samples mostram que offset tem efeito, mas não provam isso (chat_screen.json:668 é o último filho). Precisa de teste no Minecraft antes de afirmar na interface.
- Animação de offset em filho direto de stack/grid: funciona no app, mas a varredura não achou nenhum exemplo nos samples (apenas 4 referências diretas @ de offset/size, todas em raiz de definição). Falta validar no jogo.
- Tamanho da célula de grid: o app usa largura da grid / colunas. Nos 7 samples com tamanhos numéricos, a grid é exatamente colunas x célula, então não dá para distinguir. Testar no jogo uma grid maior que suas células.
- Base de %c em panel comum: a wiki diz total dos filhos e o app usa a maior extensão (tamanho + offset numérico). Não verifiquei no jogo.
- Regra exata do alinhamento automático de texto por âncora (INS-017): a wiki confirma que existe, mas não dá o mapeamento.
- Decisões do usuário: (1) Alt deve continuar abrindo a prévia In Game fora da seleção? (2) Shift hoje desliga guias: qual tecla fica para isso se Shift passar a travar proporção? (3) Imagem deve manter trava automática de proporção? (4) Seta em offset percentual deve mover 1 px ou 1%?
- Efeito colateral do teste: cliquei em Abrir documentação de offset, que chama shell.openExternal; o navegador padrão pode ter aberto a wiki. Nenhum outro efeito fora do repositório, e nenhum processo meu ficou aberto.
- Para carregar texturas, usei um resource-sources.json no perfil temporário apontando para os samples em modo leitura, porque o caminho padrão do app não os encontra nesta máquina. Fontes consultadas: https://wiki.bedrock.dev/json-ui/json-ui-documentation, https://wiki.bedrock.dev/json-ui/json-ui-intro e https://wiki.bedrock.dev/json-ui/best-practices.

## Animações (seção 6.4, fluxo E): timeline, keyframes, easing, interpolação, prévia, ida e volta do JSON, exportação e ciclo com o controle

Com pacote aberto, o caminho básico funciona com mouse real. Fade por preset leva 5 cliques até o JSON (selecionar, aba Animação, +, preset, Criar e aplicar). Deslocamento leva 5 ações (4 já no modo). Fade personalizado leva cerca de 10, porque os dois keyframes nascem iguais.
Validados: keyframes (adicionar, mover, apagar, duplicar, colar), scrub, zoom, undo/redo, salvar, exportar pasta e evento em simulação. Alpha, offset, size, color, uv e clip seguem o JSON na prévia. Nada foi testado no Minecraft.
Risco maior (P0): todo commit de keyframe regrava o vínculo do controle. Um controle com offset literal e anims perde o literal. Trocar só o easing em test_anims_screen.json oficial levou o documento de 9,7 KB para 30,9 KB, com a árvore de common.base_screen copiada para a tela.
P0: remover animação grava `from` no controle (fade-in termina em alpha 0; slide muda a posição).
P1: instalação limpa sem pasta quebra Criar e aplicar; arrastar em Design desliga a animação; Loop apaga o movimento de 2 keyframes; flip_book novo não é configurável; cadeias e herança geram definições duplicadas e órfãs.
Formato: easingNames tem 32 valores, iguais aos 32 da wiki, e os 14 valores usados nos samples (121 usos) estão incluídos, sem easing inventado na UI. Porém nada valida easing, anim_type ou faixa ao importar ou exportar, e frame_step sai como vetor (samples: 32 de 32 números).
Curvas: 29 de 31 iguais a easings.net; in_out_back e in_out_elastic divergem. spring é linear, com aviso.
Importação oficial: 68 de 181 definições entram na timeline; dessas, 60 recompilam, 53 sem diferença e 7 só com frame_step/initial_uv. As demais ficam intactas no JSON.
Scripts e capturas: E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/. Testes unitários de animação: 53 de 54 (a falha depende de arquivo externo ausente).

### Perguntas em aberto

- Como o jogo trata frame_step em vetor e qual é o passo real do flip_book? As conclusões vêm dos samples (comentário Unused, bell com 8 contra 16). Falta confirmar no Minecraft.
- Quais são as curvas reais de spring, in_out_back e in_out_elastic no jogo? Só houve comparação com easings.net.
- Duas chaves com o mesmo nome (child e child@m.base_anim): qual vence no jogo? Não foi testado.
- Decisão de produto para ANIM-02 e ANIM-04: passar novos vínculos para anims, forma da wiki, muda o JSON gerado e o teste test/animation-binding.test.js. As referências diretas seguem válidas nos samples (alpha 26, offset 6, size 1, color 4, uv 39).
- Design deve mostrar from ou to em animação sem play_event? A correção de ANIM-13 cobre só o caso com evento.
- Fora do meu subsistema: o painel de Diagnósticos continuou mostrando os itens de bem_vindo.json 4 s depois de abrir outro arquivo pelo explorador, até a primeira edição (E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/23a-diagnosticos.png).
- Evidências rodaram sobre o dist atual, gerado às 19:59, antes do último commit (20:03); as linhas citadas são de src/ nesse commit. Confirmar que dist corresponde a src ao corrigir.
- Não validado: digitar JSON no modo Dividido com a timeline aberta, marquee, seleção com Shift e Parar durante a reprodução.

## UX geral, primeiro contato e erros (seções 7, 10, 16; fluxos A e G; auditoria de nome)

Testado no app real (Electron + Playwright, janela visível, perfil novo), 82 itens de menu clicados em 2 cenários, 1280x720, 1920x1080, 1050x680, claro e escuro, cerca de 320 capturas. Scripts e capturas em E:\Claude\Projetos\Bedrock-UI-Manager\artifacts\audit\ux. Nada rastreado foi alterado.
Risco maior: sem base vanilla (estado de todo usuário novo, e também desta máquina, porque Documentos aponta para o OneDrive) assets.documentSources fica indefinido. Selecionar um controle mostra "Cannot read properties of undefined (reading 'get')", o Inspector perde as propriedades, e inserir, exportar para pasta e Variáveis falham. Correção de 1 linha.
Fluxo G quebrado: abrir JSON inválido dá erro cru de JavaScript e a sintaxe não aparece. Corrigir depois funciona. Diagnósticos ficam com a lista do documento anterior a cada abertura ou troca de aba, mesmo com arquivo válido.
Proteção de dados: a recuperação local se perdeu em queda 45 s após a edição (com 80 s funcionou), embora a barra diga "recuperação local ativa". "Salvar no original" sobrescreve referência protegida sem aviso. Delete apaga controle atrás de modal aberto.
Fluxo A: a Início é boa e clara; o tropeço é o que vem depois (tabuleiro magenta, 5 alertas, tutorial só de texto).
Visual: aba ativa sem destaque, submenu Exibir com 77 px de altura, ✓ invisível no tema claro, Duplicar/Excluir sobrepostos, Editar com itens "↶" e "↷".
Funciona bem: Início, tela de 1920, contraste escuro, foco visível, fechar com alterações, conflito de salvamento, importação de pasta na Biblioteca, recentes.
Resposta à seção 7: começar sim; nomes e salvar/exportar/aplicar confusos; alterações não salvas só parcialmente visíveis; opções demais; erros quase sempre crus.

### Perguntas em aberto

- Na primeira rodada completa dos 82 itens, com janela oculta e máquina carregada, o renderer caiu com 'Target crashed' depois de 'Iniciar tutorial novamente'. Não reproduziu em duas rodadas seguintes. Vale monitorar em sessão longa.
- Identificadores gerados dentro dos packs do usuário (studio_form_title, studio_action_router, studio_action_rows, textures/studio_generated, studio_menu): mudar só nos arquivos novos ou manter? Mudar exige continuar lendo os antigos.
- package.json name 'bedrock-ui-studio' foi tratado como técnico a preservar, porque app.setName já fixa a pasta de dados. Confirmar se pode ser mantido.
- Prioridade de UX-01 e UX-04 como P0 foi decisão minha: UX-01 é exceção tratada, mas atinge toda instalação nova; UX-04 é perda real de dados dentro de uma janela de tempo. O orquestrador pode rebaixar para P1 se preferir o critério estrito.
- Janela exata de perda da recuperação não foi medida além de 45 s (perdeu) e 80 s (recuperou).
- Downloads reais da Biblioteca Vanilla não foram testados, e uma queda com desligamento do sistema também não.

## Biblioteca de documentação e sistemas auxiliares (seções 9 e 10)

A Biblioteca abre, tem 483 entradas e funciona sem rede (0 requisições http). Favoritos, notas e o laboratório JSON passaram com mouse e teclado reais.
O conteúdo é fino: 314 de 399 propriedades só dizem "Propriedade X · grupo · catálogo Bedrock Wiki" e 305 entradas não têm demo. Referências cruzadas, problemas comuns, preview x jogo e compatibilidade por entrada estão ausentes.
Maior risco (P1): sem base vanilla, o Inspector perde as propriedades e seis ferramentas quebram com erro em inglês. Nesta máquina isso é o padrão, porque o Electron procura os samples em OneDrive\Documentos.
Maior risco (P1): "Renomear variável" desliga em silêncio os parâmetros das instâncias do template. "Cartão A" virou "Sem título".
Erros factuais com efeito real (P2): o raspador do catálogo poluiu enums e o Inspector grava text_alignment=anchor_from e orientation=stack_panel sem aviso. text_wrapping é propriedade inventada. frame_step sai como vetor, mas os samples só usam número.
Fade-in e fade-out (receitas e preset) não mudam nada na tela: falta propagate_alpha. O tutorial conclui mesmo assim.
Central de Aprendizado: 16 de 42 lições sem alvo visível, "Mostrar área" não resolve, e o exercício do botão manda usar um painel vazio.
Auxiliares validados no fluxo básico: camadas 3D, editor de pixels, 9-slice, 26 presets, templates, bindings, Action Form, cenários, inventário, entidades e localização. Parciais: variáveis, factories, busca (sem busca global), configurações e notificações.
Sem validação no Minecraft: nada foi aberto no jogo; o que depende dele está em openQuestions.
Dois falsos positivos descartados: contraste do tema claro e diálogo invisível. A janela oculta de teste congela CSS e rAF.
Scripts e capturas: E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/biblioteca/. Nada rastreado foi alterado, sem build e sem commit.

### Perguntas em aberto

- frame_step vetor funciona no jogo? Falta testar no Minecraft. Também falta decidir como representar tira vertical, pois nenhum sample conferido usa.
- Flipbooks com frame_step 0 ou ausente e vários quadros (smithing_table_2, play.anim_realms_stories_icon, confirm_delete_account) sugerem que o jogo usa uv_size como passo. A prévia fica no primeiro quadro pelo código de animations.js:29. Hipótese ainda não confirmada no jogo nem executada na prévia.
- text_wrapping não existe em samples nem na wiki, mas falta confirmar no jogo antes de removê-la.
- Qual type é aceito pelo jogo: scroll_track (samples) ou scrollbar_track (wiki)?
- localize: a wiki diz padrão false e o Studio sugere true. Qual é o padrão real?
- textures/ui/white local é 15x15 branco com borda preta; os samples usam 85 vezes White e 1 vez white. Em sistema sensível a maiúsculas o arquivo é outro? Isso muda a aparência das lições, que usam white como fundo liso.
- #player_level aparece em lição e em context.js, mas não nos samples nem no catálogo. Existe em alguma versão?
- O caminho padrão dos samples deve considerar também %USERPROFILE%/Documents quando Documents está redirecionado para OneDrive?
- A janela de teste fica oculta, então CSS e rAF não avançam. Testes de animação e captura precisam de janela visível ou de finalizar animações antes de medir.

## Dependências, build, desempenho e testes (seções 12, 14 e 15)

Build e empacotamento estão saudáveis: dist é idêntico a um build limpo de HEAD (só muda a URL das fontes), lockfile coerente (17/17) e a lista files está completa. Todos os módulos de runtime rodaram num app.asar simulado com só fflate e jsonc-parser. O executável não foi gerado, por regra.
Achado central: o baseline de interface (58 pass, 188 fail) reflete o ambiente e um bug real. Aqui app.getPath('documents') é C:\Users\Coneg\OneDrive\Documentos, então o app não acha os samples em C:\Users\Coneg\Documents. Sem base carregada, Resources não tem documentSources e o Inspector quebra com o mouse real (P1).
Com samples visíveis em cópia isolada: 145 pass, 99 fail, 2 travados. Com a correção de 1 linha e sem samples: 48 dos 75 testes do erro voltam a passar. Nenhum teste regrediu.
Risco de distribuição (P1): as fontes Minecraft Seven e Five ("(c) Mojang AB. All rights reserved") e a Ten entram byte a byte no dist, portanto no exe, ao contrário do que diz src/fonts/README.md. Texturas, JSON UI e .lang vanilla não entram (0 ocorrências).
Segurança: sandbox, contextIsolation e CSP funcionam e 18 chamadas hostis ao IPC foram barradas. Mas em file:// o renderer lê qualquer arquivo local por fetch e Electron aprova permissões por padrão. Não achei caminho de exploração (0 innerHTML).
Desempenho: abertura 1,4 s sem samples e 3,6 s com samples, 13.461 arquivos. Arraste p95 de 7 ms, mas soltar congela 0,6 a 0,9 s (até 1,8 s com a máquina carregada). Sem vazamento em 120 trocas de aba, 30 aberturas e fechamentos e 36 trocas JSON/Visual.
Testes .test.js confirmados: 572 pass, 7 fail, 4 skip no repositório e 571/8/4 em export limpo (fixture ignorada pelo .gitignore).
Ressalvas: todos os tempos foram medidos com outros processos de auditoria rodando (CPU entre 42% e 100%). Os "Target crashed" de 09-run.txt foram causados pelo meu comando timeout (exit 143), não são defeito.

### Perguntas em aberto

- Fontes: qual estratégia adotar antes de gerar o executável? Retirar Seven, Five e Ten e carregar de fonte do usuário, ou trocar por fonte livre? A leitura final das Diretrizes de Uso precisa ser feita na página oficial, que não respondeu aqui. Minecraft Ten não traz copyright e tem origem desconhecida.
- Samples: devem continuar em C:\Users\Coneg\Documents ou o app deve instalar a biblioteca vanilla como caminho padrão? Isso define o ambiente oficial da suíte de testes.
- Packs de terceiros (pack.name, spire_of_echoes, OreUI_API_RP, BR_RP, Bedrock Ui+): o usuário pode fornecê-los para a suíte, ou os testes devem virar skip e fixtures mínimas?
- Instalar Chrome para os 8 testes web (test:web), ou migrá-los para o Chromium do Playwright?
- As 25 falhas por asserção com samples não foram separadas entre teste desatualizado e regressão real: precisam de triagem cruzada com as outras auditorias. Lista em artifacts/audit/build/ui-triage.json.
- Electron 42 ainda está na janela de suporte? A política cobre as 3 últimas versões estáveis, mas não confirmei qual é a mais recente hoje.
- Os tempos foram medidos com outros processos de auditoria rodando. Convém repetir 06-startup.mjs e 07-perf.mjs com a máquina ociosa antes de usá-los como referência final.

## lacunas

As 9 auditorias deixaram 5 buracos: gerenciamento de projetos sem dono, objetivo da seção 24 nunca feito de ponta a ponta, Fluxo H nunca integrado, packs parciais nunca editados e executável nunca aberto. Verifiquei os 5 no app real, com scripts e logs em E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/lacunas.
Novos P0: (1) exemplo aberto pela Biblioteca fica fora de toda proteção: editar e fechar perde tudo sem pergunta, sem recuperação e fora de Salvar todos. (2) Uma seta em controle herdado apaga o bloco modifications e copia a árvore vanilla para o pack (356 para 14.135 bytes).
Novos P1: Delete em herdado grava na referência protegida, a exportação sai sem a exclusão e Ctrl+Z desfaz outro documento até invalidar o JSON. Ctrl+S com campo do Inspector em edição não grava e mostra exceção DOM. ZIP/MCPACK não registra UI nova, com 0 avisos. O objetivo final não fecha sem criar pack à mão, e nada ensina a ligar a UI a uma tela do jogo.
Boas notícias com execução: Fluxo H em 200 passos e 2 sementes (uma com autosave) sem mistura entre abas, undo/redo coerente e histórico restaurado depois de reabrir. Trocar de pack com abas sujas não perde dados. Exportação de textura e animação passou no fluxo básico. ZIP e brarchive hostis foram recusados. Referência circular não trava. .lang muda só a linha editada, testado no modelo. A mesclagem de pack parcial na prévia funciona.
O executável empacotado abriu pela primeira vez: Monaco, salvar, exportar e importar MCPACK dentro do asar, sem erros. Usei electron-builder --win dir em pasta de artefatos, sem pnpm build e sem tocar em dist. Apaguei o pacote (368 MB) depois do teste.
Continuam sem validação: jogo real, instalador portátil, Biblioteca Vanilla pela internet, versão de navegador e queda de energia. Testes de regressão visual não existem.
Nada rastreado foi alterado. scripts/run-all-ui-tests.mjs já estava sem rastreio e não é meu. Removi meus temporários e encerrei meus processos.

### Perguntas em aberto

- UI em namespace próprio, registrada em _ui_defs.json e sem referência de tela, aparece no jogo? LAC-06 depende dessa confirmação.
- A escrita por pai/filho reproduz no jogo e na prévia o resultado da materialização atual? Precisa ser confirmado antes de adotar em LAC-02.
- O exemplo da Biblioteca deve ser tratado como documento normal? Recomendo que sim, mas quem decide é o dono do produto.
- Qual processo segura o arquivo no EPERM de LAC-09? O antivírus é hipótese, não isolei.
- O instalador portátil funciona? Ele não foi gerado, só a pasta win-unpacked sem ícone. O empacotamento precisa ser refeito para repetir a13, porque apaguei o pacote.
