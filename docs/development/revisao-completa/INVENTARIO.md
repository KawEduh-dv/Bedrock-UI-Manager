# Inventário de funcionalidades

Gerado por `scripts/revisao-relatorio.mjs`. É a fotografia da auditoria, antes das correções; o estado atual dos defeitos está em `DEFEITOS.md`.

| Classe | Itens |
| --- | ---: |
| Implementada e validada | 167 |
| Implementada, mas não validada | 23 |
| Parcial | 152 |
| Com defeito conhecido | 88 |
| Ausente, mas necessária | 33 |
| Obsoleta ou redundante | 5 |

## Integridade de dados e exportação (chave dados; prompt, seções 11 e 16; fluxos F, G e H)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Parsing JSONC (comentários, vírgula final, BOM como espaço) | Implementada e validada | n01-samples-parse.mjs: 187 arquivos de ui/, 0 erros, 152 com comentário, 0 chaves duplicadas. s18: 206 arquivos abertos no app. |
| Serialização por patch textual (jsonc modify) | Implementada e validada | s18-all-samples.mjs (s18.log, s18b.log): 205 de 205 com exatamente 1 diferença semântica, mesmo número de comentários e de LF. A única falha foi _ui_defs.json, raiz sem objeto de controle: erro do meu script, não do app. |
| Preservação de propriedades desconhecidas | Implementada e validada | s15-inspector-types.mjs: custom_unknown e literal 1.0 intactos depois de 8 edições no Inspector real; s05 e s18 sem perdas. |
| Ordem de propriedades | Implementada e validada | Comparador de s18 acusa mudança de ordem: 0 ocorrências em 205 arquivos. |
| Tipos JSON pelo Inspector | Implementada e validada | s15: número continua número, 50% continua string, aspas escapadas, comentários 2 de 2. |
| Referências @, herança, variáveis e bindings no texto | Implementada e validada | s05 e s18: texto preservado em edição de propriedade. Renomear símbolos não foi avaliado aqui. |
| Duplicar, Colar, Agrupar, Reordenar, Excluir sem perda de comentário | Com defeito conhecido | DADOS-12. Duplicar e Excluir executados; os demais vistos só no código. |
| Chaves duplicadas | Com defeito conhecido | DADOS-27, n04-document.mjs. |
| BOM UTF-8 | Parcial | s07 e n04: abrir, editar, formatar, renomear e salvar preservam. Em manifest ou _ui_defs a exportação para pasta falha (DADOS-14). |
| CRLF | Implementada e validada | s05: hud_screen 4175 para 4180 CRLF, 0 LF, após edição por seta e texto no Monaco. |
| EOL misto e CR puro | Parcial | s07: sem edição os bytes ficam. s19 eol: primeira digitação no Monaco normaliza o arquivo inteiro (DADOS-30). |
| UTF-16, Latin-1 e binário | Com defeito conhecido | DADOS-01, s07-report.json, s22. |
| Arquivo vazio, truncado, raiz não objeto, NUL | Parcial | s07: abre sem travar e preserva bytes, mas a primeira renderização falha (DADOS-07). |
| Fluxo G: identificar erro, corrigir e continuar | Parcial | s16: depois do erro inicial, clicar em diagnóstico, corrigir e salvar funciona. A abertura mostra diagnósticos errados (DADOS-07). |
| Caminho e nomes Unicode | Implementada e validada | s05, s07 (pasta Ação 日本語 🧪) e s20 unicode-zip: exporta e reimporta ui/tela_açã_日本.json. |
| Arquivos grandes | Parcial | store_common 408 KB abre em cerca de 2,3 s. s07: 5,9 MB em 30 s; 36 MB em 99 s com RangeError no render (DADOS-29). |
| Aninhamento profundo | Parcial | s07: 2 mil níveis dão RangeError; 20 mil não abre e o app segue vivo. A queda vista numa rodada não se repetiu. |
| Salvar e escrita atômica | Parcial | s08: falha simulada em tmp, .bak e rename mantém disco, aba suja e sem .tmp. Defeito do .bak em DADOS-15. |
| Pasta sem permissão (ACL negada) | Implementada e validada | s08 B: disco intacto e aba suja. Mensagem crua em DADOS-22. |
| Arquivo apagado por fora | Implementada e validada | s08 D: não recria sem aviso, aba segue suja. |
| Salvar e fechar quando o salvamento falha | Implementada e validada | s08 F: janela fica aberta e aba suja. |
| Exportar cópia (Ctrl+Shift+S) | Implementada e validada | s09 caso 6: grava a cópia; a aba continua na origem e suja. |
| Salvar como real | Ausente, mas necessária | Menu só tem Exportar cópia; a aba não muda de arquivo (DADOS-23). |
| Salvar todos | Parcial | Código salva todas as abas JSON sujas (src/app.js:768), sem execução dedicada aqui. s20 saveall-lang: .lang continua sujo (DADOS-17). |
| Salvar no original | Com defeito conhecido | DADOS-19, s09 caso 7. |
| Autosave de arquivos (opcional) | Implementada e validada | s13 A1 grava em 2,7 s com intervalo de 5 s; s20 não grava JSON inválido. |
| Recuperação local depois de queda | Parcial | s10: processo principal morto 0,9 s e 7 s depois da edição recupera o texto, mas sem caminho (DADOS-18). Cota do localStorage não atingida com 11,5 milhões de caracteres. |
| Histórico entre abas e sessões | Implementada e validada | s13 H1 a H6: Ctrl+Z e Ctrl+Y depois de fechar aba e reiniciar; arquivo alterado por fora não aplica o histórico. |
| Memória e custo do histórico em uso longo | Com defeito conhecido | DADOS-20, s22 e s23.log. |
| Arquivos recentes | Parcial | s13 H4 registra e reabre depois de reiniciar. Arquivo apagado mostra ENOENT cru e a entrada fica (DADOS-22). |
| Conflitos com o disco | Com defeito conhecido | s09 casos 1 e 2 e s20 detectam ao salvar e aba limpa em pack recarrega. DADOS-02 anula a proteção; DADOS-23 cobre a resolução. |
| Fechar com alterações não salvas | Com defeito conhecido | DADOS-03. test/close-ui.js cobre só documentos JSON. |
| Queda do renderer | Com defeito conhecido | DADOS-08. |
| Trava de instância única | Ausente, mas necessária | DADOS-21. |
| Exportar para pasta | Parcial | s05: 2.714 arquivos, nenhum faltando ou sobrando. test/folder-export-ui.js passou. Defeitos DADOS-11, 13 e 14. |
| Falha no meio da exportação para pasta | Implementada e validada | s24: ENOSPC simulado no 2º arquivo, nenhuma pasta parcial. |
| Exportar ZIP / MCPACK | Parcial | s05: 51 MB, reimportação sem arquivos alterados. Defeitos DADOS-10, 16 e 17. |
| Importar ZIP, MCPACK e MCADDON | Parcial | s12: subpasta, manifest com BOM ou comentário, MCADDON aninhado, traversal e colisão tratados. Defeitos DADOS-22, 24 e 25. |
| Ciclo completo em pack aberto como pasta | Implementada e validada | s05-report.json nos 5 arquivos pedidos, com pasta Unicode. |
| Ciclo completo em MCPACK importado | Com defeito conhecido | DADOS-04. |
| Ciclo completo em vanilla | Com defeito conhecido | DADOS-05. |
| resource-copy.cjs | Implementada, mas não validada | Só teste unitário: 29 de 29 passaram no conjunto de dados. Não exercitei pela interface. |
| brarchive.cjs | Implementada, mas não validada | Só teste unitário. Sem .brarchive real na interface. |
| Durabilidade contra queda de energia | Implementada, mas não validada | io.cjs não faz fsync antes do rename; não reproduzível aqui. |
| test/real-archives-ui.js | Obsoleta ou redundante | Caminho fixo C:/Users/KawEduh.DESKTOP-1MNB16I/Downloads. |

## Texturas, recursos e editor externo (seções 6.1 e 6.2; fluxo D)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Resolução sem extensão (.png, .tga, .jpg, .jpeg) e TGA 24/32 bits | Implementada e validada | s01-caminhos.mjs: pixels do canvas corretos para todos os formatos. Captura s01-caminhos.png. |
| Resolução com extensão explícita | Parcial | s01: textures/ui/png_a.png carrega, mas a extensão é descartada: textures/ambos.png abre ambos.tga e png_a.tga abre o .png. |
| Referência com caixa diferente, ./, / e barra invertida | Parcial | s01: a imagem carrega em todas as formas. Porém a invalidação falha (s02), a nine-slice some com ./ (s16) e os Diagnósticos acusam falso ausente (s01b). |
| Caminho com acento e espaço (pasta do pack, arquivo, editor .exe) | Implementada e validada | s01, s02 e s06: carregar, detectar edição e passar argumento ao .exe real em 'Pacote de Ação\textures\ui\botão_azul_editada.png'. |
| Caminho absoluto e texture_file_system RawPath | Ausente, mas necessária | s16 passo 2: estado missing com mensagem genérica. texture_file_system não é lido pela prévia (grep em src/). |
| Prioridade projeto > extra > vanilla com mesmo nome e extensão | Implementada e validada | s10 A3 e s14: o arquivo do projeto vence. |
| Prioridade entre packs com extensões diferentes | Com defeito conhecido | s10 A1/A2: a vanilla vence o projeto. Ver TEX-10. |
| Decodificador TGA | Parcial | s11-tga-vanilla.cjs: 3326 de 3328 TGAs oficiais decodificam. Os 2 que falham são colormap tipo 1 (water_*_grey_normal). Nenhum caso de alfa ignorado. |
| Orçamento de imagens decodificadas (trimImages) | Implementada e validada | s20: 2 documentos de 144 MiB cada, 8 trocas de aba, 0 pixels errados. |
| Atualização após edição externa, referência simples, com aba ativa | Implementada e validada | s02: escrita atômica e direta, PNG e TGA, $variável e acento em cerca de 250 ms. |
| Atualização com referência .png, caixa diferente, ./ ou fora de textures/ | Com defeito conhecido | s02: nunca atualiza. Ver TEX-03. |
| Mudança de dimensão da imagem | Implementada e validada | s10 B1: controle size default passa de 16x16 para 64x32. |
| Troca de modos e telas (Dividido, JSON, In Game, Animação, _ui_defs, Início, redimensionar, minimizar, fechar e reabrir aba) | Implementada e validada | s03 passo 4 e s14: textura presente em todas as transições. |
| Abas de projetos diferentes | Com defeito conhecido | s03 passo 8 e s16 passo 5. Ver TEX-02. |
| Arquivo novo ou renomeado fora do app | Ausente, mas necessária | s04: sem detecção; o Explorador segue listando o nome antigo. Só Abrir pasta atualiza. Ver TEX-05. |
| Arquivo apagado e depois restaurado | Parcial | s04 passos 3 e 3b: recupera ao restaurar, mas fica placeholder cinza e nenhum diagnóstico. |
| PNG corrompido, truncado e depois consertado | Parcial | s04 passos 4 a 4c: recupera sozinho, porém o erro não chega aos Diagnósticos. |
| PNG enorme (16384x16384, arquivo de 1 MB) | Implementada e validada | s18: estado error, sem queda do renderer. |
| Arquivo bloqueado | Com defeito conhecido | s08, s09 e s18. Ver TEX-06. |
| Duas gravações seguidas | Parcial | s08: 0 de 75 obsoletos em documento leve. s09b e s09c: perda com 300 e 2500 controles. Ver TEX-07. |
| Editor externo: abertura do .exe sem shell | Implementada e validada | s06: argc=1 com caminho Unicode correto no log do .exe real. |
| Editor externo: abrir a imagem selecionada, detectar, reabrir | Com defeito conhecido | s06 e s13. Ver TEX-08. |
| Botão Atualizar cópia externa | Parcial | s06 passo 5: funciona, mas só dentro do modal e só no rascunho que criou a cópia. A prévia é atualizada; o rascunho não. |
| Persistência após fechar e reabrir o app | Implementada e validada | s06 passo 12 e s12 passo 5: referência e pixels corretos em nova instância. |
| Importar PNG pelo Inspector | Parcial | s12: importa e aplica; a imagem importada não é vigiada; caminho repetido mostra EEXIST cru. |
| Importar pela janela Recursos (#import-image) | Implementada, mas não validada | Só li o código (src/app.js:985). Não executei. |
| Adicionar e remover pasta extra | Parcial | s14: funciona, mas após remover fica placeholder cinza com estado missing (TEX-11). |
| Pack aberto de ZIP | Implementada e validada | s16 passo 6: textura carregada de userData/imports. |
| Nine-slice por sidecar .json | Parcial | s07 e s16: leitura correta; edição externa não é detectada e sidecar inválido é ignorado sem aviso. |
| Miniatura do Inspector após edição externa | Implementada e validada | s07 b2: atualiza junto com o canvas. |
| Prévia do Explorador e miniaturas do seletor após edição externa | Com defeito conhecido | s07 c2 e d2. Ver TEX-14. |
| Limpar cache de imagens (Configurações) | Implementada e validada | s13 H1 e s18 1d: recupera referência obsoleta e lock preso. Serve de contorno; a chamada foi feita via studioTest.settings.host.clearCache, não pelo clique no botão. |
| Monaco durante evento externo | Implementada e validada | s17 passo 2: cursor, versão do modelo e foco intactos. |
| Hover de textura no Monaco e exportação de texturas para pasta/ZIP | Implementada, mas não validada | Não executados nesta auditoria. |
| Versão de navegador (browser-platform.js) | Implementada, mas não validada | Não executada. |
| Mensagem 'TGA: preservado, decodificação não implementada' e variável textureRevision | Obsoleta ou redundante | src/app.js:694: TGA já é decodificado. textureRevision (src/app.js:524 e :564) só é incrementada, nunca lida. |
| Teste test/external-texture-editor-ui.js | Parcial | Intercepta o spawn e ele próprio avisa que não testa um editor real; não cobre detecção automática. |

## Ferramentas de desenho, seleção e viewport (seção 6.5; fluxos B e C)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Novo documento: botão + (#new), Arquivo > Novo, Início > UI vazia | Implementada e validada | s02-new.mjs e s28-home.mjs: cria sem_titulo.json com main 320x200 e namespace custom; ferramentas ficam disponíveis. Não pede nome nem namespace. |
| Ferramentas > Inserção rápida (panel, label, image, button, stack_panel, grid) | Parcial | s03-quick.mjs e s41-create-drag.mjs: insere com tamanho padrão, mas o menu fica aberto sobre o canvas e os rótulos são nomes crus (DES-21). |
| Selecionar e mover (botão da barra) | Implementada e validada | s11-edge.mjs: cancela a ferramenta e volta a aria-pressed=true em Selecionar. |
| Desenhar Panel | Parcial | s06-tools.mjs v: ativação, prévia e finalização corretas, JSON [100,70]/[40,25]. Depois de desenhado não responde a clique (DES-04). Sem base, DES-01. |
| Desenhar Image | Parcial | s06-tools.mjs v, s26-image.mjs: cria o controle, mas a imagem não preenche a caixa e o primeiro resize salta (DES-05). |
| Desenhar Label/texto | Parcial | s06-tools.mjs v: funciona; desenhado com uma imagem selecionada vira filho dela (DES-03). Sem edição direta no canvas: duplo clique só seleciona (código de app.js:894 lido, não executado num label). |
| Desenhar Button | Parcial | s06-tools.mjs v: gera button@common_buttons.light_text_button. Sem base cai em type:button simples. Entra como filho do selecionado (DES-03). |
| Desenhar Grid | Parcial | s08-flow.mjs: cria grid 4x3, calcula grid_position e recusa célula ocupada. Não há sobreposição visual das células; grid vazio não responde a clique (DES-04). |
| Desenhar Stack Panel | Parcial | s08-flow.mjs: posição gerenciada pelo layout e status avisa; o segundo filho vai para dentro do primeiro (DES-03). |
| Cursor de modo (crosshair no canvas) | Implementada e validada | s06-tools.mjs: computed cursor crosshair em todas as ferramentas; volta ao normal ao terminar. |
| Indicação visual da ferramenta ativa na barra | Com defeito conhecido | s30-rail.mjs, s30-rail-armed.png igual a s30-rail-idle.png (DES-08). |
| Prévia durante o desenho (retângulo e dimensões, sem gravar JSON) | Implementada e validada | s06-panel-mid.png; s06-tools.mjs unchanged=true em todas as ferramentas. |
| Cancelar com Esc antes e durante o arraste | Implementada e validada | s11-edge.mjs casos A e B: JSON inalterado, sem seleção do que está atrás. |
| Tamanho mínimo e clique sem arraste | Com defeito conhecido | s11-edge.mjs caso D: 1x1 é aceito; clique sem arraste desarma sem aviso (DES-11). |
| Seleção automática do criado e abertura do Inspector | Parcial | s06-v-panel-done.png com base: correto. s06-panel-done.png sem base: quebra (DES-01). A árvore não destaca (DES-10). |
| Onde o novo controle entra na hierarquia | Com defeito conhecido | s07-flowb.mjs e s07-flowb-hier.png (DES-03). |
| Coordenadas com zoom 50/100/300%, roda do mouse e pan | Implementada e validada | s10-zoom.mjs: retângulo final coincide com o desenhado, a menos do encaixe (até 3 px na tela). s37-zoom3.mjs para mover, redimensionar e marquee a 300%. |
| Desenho por cima de elementos existentes | Implementada e validada | s11-edge.mjs caso E: o controle atrás não é selecionado nem movido. |
| Captura de ponteiro ao sair do canvas | Implementada e validada | s11-edge.mjs caso F e s11-capture-out.png: limita à borda do canvas e finaliza fora dele. |
| Iniciar o desenho fora do canvas (área escura da viewport) | Parcial | s11-edge.mjs caso G: nada acontece e a ferramenta segue armada. |
| Pan com botão do meio e zoom com roda | Parcial | s10-zoom.mjs: ambos funcionam; o pan falha com ferramenta armada (DES-12). |
| Ajustar enquadramento (#fit) e alças depois do ajuste | Implementada e validada | s32-misc.mjs caso c. |
| Presets vanilla (26 presets, Desenhar no preview) | Implementada e validada | s16-rail.mjs e s17-perf.mjs: os 26 desenhados com JSON coerente. Sem base o diálogo avisa, mas os botões seguem ativos e nada acontece (s39-nv-rail.mjs). |
| Alinhamento (painel Posicionar) | Implementada e validada | s21-multi.mjs: alinhar à esquerda, distribuir e undo corretos. |
| Camadas 3D | Parcial | s19-rail2.mjs e s19-layers.png: abre, lista e fecha com Esc. Rotação e separação não exercitadas. |
| Seleção por clique em controles visuais | Implementada e validada | s13-select.mjs e s14-move.mjs. |
| Seleção por clique em Panel, Grid e Stack vazios | Com defeito conhecido | s25-pick.mjs (DES-04). |
| Ctrl+clique e marquee com Ctrl+arrastar | Implementada e validada | s13-select.mjs (contido e cruzado), s37-zoom3.mjs (a 300%, saindo do canvas e Esc). |
| Shift+clique seleciona o painel pai | Implementada e validada | s13-select.mjs caso 5. |
| Alt+clique alterna candidatos (README.md:57) | Com defeito conhecido | s13-select.mjs caso 6 (DES-07). |
| Mover com mouse: âncoras, offset em %, filho, multisseleção, Esc, undo/redo | Implementada e validada | s14-move.mjs, s37-zoom3.mjs; botão composto inteiro em s41b.mjs. |
| Guias e encaixe ao mover; Shift desliga | Implementada e validada | s14-move.mjs snap move; s15-resize.mjs. |
| Redimensionar pelas 8 alças, cursores e tamanho em % | Implementada e validada | s15-resize.mjs: geometria correta, mínimo 1x1, 25%+20px preservado, Esc cancela. |
| Shift proporcional ao redimensionar | Ausente, mas necessária | s15-resize.mjs: razão 1,5 virou 2,118 (DES-06). |
| Alt redimensiona pelos dois lados | Parcial | s15-resize.mjs: funciona só se Alt vier depois do mouse down (DES-07). |
| Redimensionar imagem | Com defeito conhecido | s26-image.mjs e s27-ratio.mjs (DES-05). |
| Mover com setas (nudge) | Parcial | s14-move.mjs funciona; logo após desenhar não funciona (DES-16); com multisseleção move só um (DES-09). Direita, direita e baixo geram 2 passos de undo. |
| Hierarquia: ordem por menu, camada por setas, reordenar em stack | Parcial | s20-hier.mjs (Mover depois no contêiner e ↑↓) e s25-pick.mjs (duplo clique, arrastar e Aplicar) funcionam. Barra da Hierarquia com defeito visual (DES-19). |
| Hierarquia: arrastar na árvore e reparentar | Ausente, mas necessária | s20-hier.mjs draggable rows 0; s32-misc.mjs caso d (DES-20). |
| Agrupar seleção | Implementada e validada | s21-multi.mjs: geometria preservada e undo. Desagrupar não foi exercitado. |
| Duplicar, copiar, recortar e colar | Parcial | s20-hier.mjs e s21-multi.mjs: funcionam para um controle; Ctrl+V cola dentro do próprio selecionado (DES-03); duplicar ignora a multisseleção (DES-09). |
| Excluir | Parcial | s21-multi.mjs: multisseleção exclui só um (DES-09). s32-misc.mjs: exclui a raiz sem confirmação, undo restaura. |
| Undo/redo de desenho, mover, redimensionar, camada e grupo | Implementada e validada | s11, s14, s15, s20, s21: texto volta byte a byte; botões e Ctrl+Z/Ctrl+Y. |
| Salvar documento novo e reabrir em outro processo | Implementada e validada | s22-save.mjs: arquivo igual ao texto, ponto de sujo correto, cena idêntica ao reabrir. |
| Salvar arquivo dentro de pack aberto | Parcial | s33-pack.mjs: grava no original e mantém o comentário de topo; comentários dentro de controls se perdem (DES-02). |
| Desenhar em referência protegida (vanilla somente leitura) | Parcial | s24-context.mjs caso C: permite editar e avisa que salvar cria cópia. O salvamento em si não foi testado. |
| Desenho em modo Dividido | Implementada e validada | s23-modes.mjs e s23-split-after.png: JSON e preview sincronizados. |
| Ferramentas em modo Animação | Implementada e validada | s23-modes.mjs: barra oculta, sem conflito. |
| Ferramentas em JSON, In Game e troca de aba | Com defeito conhecido | s32-misc.mjs, s23-modes.mjs, s12-tab.mjs (DES-13). |
| Desenho dentro de painel de rolagem | Implementada, mas não validada | s40-last.mjs: o filho entra ao lado de scroll_touch/scroll_mouse, não em $scrolling_content. Falta confirmar no jogo, que não pode ser aberto nesta fase. |
| test/create-drag-ui.js | Obsoleta ou redundante | s41-create-drag.mjs e s41b.mjs (DES-22). |

## Layout e renderização (fidelidade, seções 5, 6.6 e 13)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Imagem padrão sem 9-slice: contain, menor lado e centralizada (image-fit.js) | Implementada e validada | Preview apenas. Pixels e capturas em E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/fidelidade/ratio-sheet.png e native-battery-preview-480x270.png (A1, B1-B4). Regra nativa sustentada por wiki e samples, não observada no jogo. |
| fill:true e keep_ratio:false esticam | Implementada e validada | A2 e A3 da bateria no preview. Combinação keep_ratio:true + fill:true segue esticando; se o jogo faz cover é pergunta aberta (A4). |
| textures/ui/White e referências com caixa diferente | Com defeito conhecido | FID-02. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/fidelidade/white-border.png |
| Aplicar transformação à textura e ao JSON em imagem padrão | Com defeito conhecido | FID-01. Fluxo real com clique no canvas e no Inspector; textura derivada sai esticada. |
| Nine-slice por metadado e por nineslice_size (número e vetor 4) | Implementada e validada | probes3.png (nine_a, nine_b, nine_c) e diálogos reais. Sem comparação com o jogo. |
| uv e uv_size | Implementada e validada | probes3.png (uv1) e B5 da bateria. |
| tiled true | Implementada e validada | D1 da bateria no preview. |
| tiled x/y, tiled+uv e tiled_scale | Com defeito conhecido | FID-09. tile-axis.png. |
| clip_ratio com left, right, up, down | Implementada e validada | probes3.png. Semântica confere com o wiki (down aparece a partir de baixo). |
| clip_direction center e clip_pixelperfect | Ausente, mas necessária | center cai no ramo left (src/preview-state.js:38). center tem 0 usos nos samples; clip_pixelperfect tem 19 e não é lido. |
| bilinear | Implementada e validada | probes3.png (bil contra nn). |
| color como tinta e alfa em color de imagem | Implementada e validada | probes3.png (tint2). |
| grayscale | Ausente, mas necessária | D6 da bateria: imagem continua colorida. 1 uso direto e 7 bindings #grayscale. |
| alpha e propagate_alpha | Implementada e validada | probes3: filho 1.0 sem propagate e 0.5 com propagate, como o wiki descreve. |
| layer relativo ao pai | Implementada e validada | probes3: layer acumulado 6 e 2, ordem de pintura correta. |
| clips_children | Implementada e validada | probes3: clip_kid recebe clip 30x30 e a captura mostra o corte. |
| allow_clipping e clip_offset | Ausente, mas necessária | 7 e 1 usos, sem leitura no motor (props.json). |
| Anchors (9 pontos, from e to) | Implementada e validada | Sondas e telas reais de inventário, baú e forno. |
| Size: px, %, %c, %cm, %sm, %x, %y, fill, default | Parcial | dims.mjs: 551 formas, 6 divergem (7 usos), todas com dois termos de porcentagem ou px + px. |
| Offset em px e % do pai | Implementada e validada | Sondas; 334 usos no censo, 285 fora dos casos divergentes. |
| Offset com %x, %y, %c ou vários termos | Com defeito conhecido | FID-04. |
| min_size e max_size | Parcial | Funcionam em geral; filho fill ignora max_size (FID-11). |
| stack_panel, fill e use_child_anchors | Implementada e validada | probes3: sa1, sa2, sb1, sb2, sf2. |
| grid: grid_dimensions, maximum_grid_items horizontal, grid_position | Implementada e validada | probes2 com os exemplos do wiki. Nos samples grid_position é [coluna, linha] (crafting_input_item_top_mid = [1,0]); o wiki diz [row, column] e está errado. |
| grid sem dimensões e grid_fill_direction | Com defeito conhecido | FID-13. |
| collection_panel | Parcial | probes2 (cp) renderiza filho e layout; sem dados reais de coleção. |
| Factories nativas (server_form, hud_title_text) | Parcial | server_form renderiza formulário de exemplo com dados de prévia. |
| Factory com control_name ou control_ids por #collection_length | Com defeito conhecido | FID-12. |
| Variáveis $x e requires em array | Implementada e validada | Telas reais e leaf2 no defaults-probe (explícito do pai vence). |
| $x|default aninhado e variables em objeto | Com defeito conhecido | FID-03 e FID-10. |
| Expressões: operadores, %.Ns, concatenação | Parcial | exprs.mjs: 733 distintas, 46 recusadas no léxico (89 usos); 55 não avaliam nem com símbolos preenchidos. |
| Bindings global, collection, view e source_control_name | Parcial | Lista de alvos fixa em src/reactive.js:2; binding_collection_prefix (672 usos) não é lido. |
| modifications em controls (insert, replace, remove) | Parcial | Lido no código: move_*, swap e arrays fora de controls ficam com aviso, sem simulação. 0 usos nos samples; o wiki documenta. Não executado. |
| Largura de texto na fonte Seven | Parcial | 10px dá M=6, i=2, l=3, t=4, iguais às larguras clássicas; comparação direta com default8.png falhou porque o mapa de glifos não é ASCII simples. |
| Escala small, large, extra_large e font_size medium | Implementada, mas não validada | Tabela 8/10/16/22 em src/text.js:5 sem fonte que a sustente; medium (21 usos) cai em normal. |
| font_type rune, smooth e MinecraftTen | Parcial | Noto e Ten carregam; rune (33 definições) cai na fonte Seven. |
| text_alignment explícito | Implementada e validada | Botões e títulos com alinhamento explícito centralizam. |
| Alinhamento automático por anchor | Com defeito conhecido | FID-07. |
| Quebra por palavra | Implementada e validada | section-text.test.js e probes (btn3). |
| Quebra de palavra longa com hífen e reticências | Ausente, mas necessária | FID-06. probes.png (btn2, btn3). |
| Altura de linha e line_padding | Com defeito conhecido | FID-05. |
| Diálogo de resolução física e escala de GUI | Implementada e validada | guiscale2.mjs: 1920x1080/3=640x360, 1366x768/3=455x256, 3840x2160/2.5=1536x864, aplicado aos campos. Só cálculo explícito. |
| Escala automática de GUI do Minecraft | Ausente, mas necessária | O próprio diálogo declara não verificada; src/viewport-model.js:3. |
| Estabilidade em outras resoluções | Parcial | start, pause, hud, inventário e server_form a 320x180; start e inventário a 270x480 e 1280x720, sem erro. Olhei só start e pause a 320x180 e start a 270x480; logo e boneco cortam a 320x180, sem referência nativa para julgar. |
| Renderers de vida, fome, armadura e barra de progresso | Implementada e validada | Captura do HUD a 640x360. |
| hotbar_slots_renderer | Ausente, mas necessária | FID-08. |
| Propriedades inherit_max_sibling_* e default_size_scales_to_ratio | Ausente, mas necessária | FID-11. 38 e 3 usos. |
| locked_color e locked_alpha | Ausente, mas necessária | FID-14. 4 e 17 usos. |
| Validação no Minecraft (seção 13) | Implementada, mas não validada | Bateria pronta em E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/fidelidade/native-battery; lado preview em native-battery-preview-480x270.png. Jogo não foi aberto. |

## Inspector e restrições de layout (seções 6.3 e 8)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Painel Propriedades do JSON com base de recursos carregada | Implementada e validada | 01-tour.mjs, 01-tour-plain.png: linhas e grupos renderizam (carga dos samples por resource-sources.json no perfil temporário). |
| Painel Propriedades do JSON em perfil sem base vanilla | Com defeito conhecido | 03-fresh-crash.mjs, 03-fresh-tree-click.png: toast com erro JS cru e painel sem campos (INS-001). |
| Unidades em size: número, px, %, %c, %cm, %sm, %y, fill, default, 100%+2px, 100% - 2px, 100%c + 4px | Implementada e validada | 04-units.mjs/04-units.json: digitação real, JSON gravado e valor do motor conferidos. |
| Expressões com termos mistos (100%c - 50%y + 24px, 24px + 3%x, -222px + 1px) | Com defeito conhecido | 04-units.json e scan-dimension.mjs: gravadas, mas o motor cai no fallback (INS-011). |
| Offset com %, px e 40% + 5px | Implementada e validada | 04-units.json: posição calculada confere. |
| Offset com %x e %y | Com defeito conhecido | 04-units.json: 50%x usa a largura do pai, a wiki diz largura do elemento (INS-011). |
| Validação de size, offset e demais vetores | Com defeito conhecido | 04-units.json, 21-focus.mjs, 10-grid.log (INS-006). |
| Campos number com limites (alpha, clip_ratio) | Parcial | alpha recusa 7 com toast (13.log); font_scale_factor não tem mínimo e chegou a -18.5 (05-font-negative.png). |
| Campos select (booleanos, enums, anchor, orientation, font_size) | Implementada e validada | 13.log g, 15.log, 24-live.mjs: orientation reflui ao vivo e grava no JSON. |
| Cor (color) | Parcial | 20.log: três campos numéricos 0 a 1, sem seletor de cor no painel. |
| Valores herdados e Remover override | Implementada e validada | 13.log e: Herdado aparece com a origem; editar grava só na instância; remover volta ao herdado. |
| Valores padrão | Parcial | 13.log f: controle mínimo mostra só texture; sem linha de size, offset ou anchor com o valor efetivo (INS-023). |
| Propriedades incompatíveis | Parcial | 20.log, 20-incompat.png: text em image some do painel; só orientation gerou aviso (INS-018). |
| Atualização em tempo real ao digitar | Implementada e validada | 13.log c e h: motor muda antes do commit em offset e font_scale_factor. |
| Atualização do Inspector durante arraste no canvas | Parcial | 24-live.mjs: status mostra x e y, mas o campo offset X fica parado até soltar. |
| Undo/Redo pelos botões e por gesto único | Implementada e validada | 05 log: um Undo desfaz o gesto inteiro; Redo restaura; campo atualiza. |
| Ctrl+Z e Ctrl+Y com foco no campo | Com defeito conhecido | 13.log d (INS-015). Ctrl+Shift+Z executa Undo, não Redo (app.js:937). |
| Seleção múltipla no Inspector | Parcial | 14.log: aplicar propriedade a vários funciona com Undo único; sem valores comuns e sem validação (INS-016). |
| Arraste numérico em campos type=number | Implementada e validada | 05-scrub.mjs: 80 px = +19 em layer; parado 1 s sem mudança; termina ao soltar, inclusive fora da janela; digitação exata funciona. 23-mods.mjs: Shift 0,1x, Alt 10x. |
| Arraste numérico em size e offset | Ausente, mas necessária | 05 log j: arraste de 60 px não muda nada; campos são texto (INS-008). |
| Arraste numérico no Inspector de animação | Ausente, mas necessária | 17.log e: alpha continua 0.5 depois de 80 px (INS-008). |
| Esc cancela arraste numérico ou digitação | Ausente, mas necessária | 05 log f e 13.log c (INS-020). Esc funciona no arraste do canvas (24-live.mjs). |
| Roda do mouse em campos numéricos | Parcial | 23-mods.mjs: ignora sem foco (correto); com foco, modificadores invertidos em relação ao arraste; 13.log a: ajuste se perde ao trocar seleção rápido. |
| Setas (nudge) em offset | Parcial | 06-stack.log F, 10-grid.log, 14.log: px funciona; % muda o percentual; forma com espaços é recusada (INS-019). |
| Redimensionar por alça, sem modificador, em panel | Implementada e validada | 07-resize.log a e o; zoom 2 confere (18.log 6). |
| Percentual preservado ao redimensionar (50%+20px) | Implementada e validada | 07-resize.log j. |
| Redimensionar simétrico com Alt, sequência natural | Com defeito conhecido | 09b-alt-natural.mjs, 09b-alt-held.png: abre In Game e não redimensiona (INS-003). |
| Geometria simétrica com Alt pressionado depois do clique | Implementada e validada | 09-alt-real.log: centro estável em panel, imagem, percentual e label, em todas as âncoras testadas. |
| Redimensionar proporcional | Com defeito conhecido | 07-resize.log b, g, h, h2, h3 e 18.log 5 (INS-004). |
| Imagem nine-slice com redimensionamento livre | Implementada e validada | 07-resize.log i. |
| Clique em filho de stack/grid seleciona o contêiner; Inspecionar filho clicado; Selecionar contêiner | Implementada e validada | 06-stack.log A, 23-mods.mjs. |
| Duplo clique e reorganizar por arraste com confirmação | Implementada e validada | 19.log 3. |
| Desanexar preservando posição | Implementada e validada | 19.log 1: s2 fica em 140,120, irmãos fecham o espaço, Undo restaura. |
| Offset em filho de stack e grid no motor e no campo | Implementada e validada | 06-stack.log H e 10-grid.log: move só o filho. Jogo: 48 filhos diretos de stack com offset nos samples (chat_screen.json:668); 2 templates de grid com offset [3,0] (progress_screen.json); 0 entre 75 filhos estáticos de grid. |
| Offset de filho de stack/grid por mouse no modo Design | Ausente, mas necessária | 06-stack.log E: arrastar o filho selecionado move o contêiner; só setas e digitação movem o filho (INS-013). |
| Anchor em filho de stack/grid | Com defeito conhecido | 16.log: JSON muda, geometria não, sem aviso no campo (INS-013). Motor segue a wiki: só com use_child_anchors. |
| Size e layer em filho de stack | Implementada e validada | 07-resize.log p (irmãos refluem); 19-layer.png: layer 5 pinta s2 sobre s3. Samples: 332 filhos de stack com layer. |
| grid_position e grid_dimensions | Parcial | 10-grid.log, 24-live.mjs: efeito correto; aceita abc (x vira NaN) e 7 em grade de 3, sem aviso. |
| Célula gerada por template | Implementada e validada | 10-grid.log, 10-generated-dialog.png: seta abre escolha de escopo; sem edição por índice. |
| Criar animação de offset em filho de stack e grid | Parcial | 11b.log e 18.log: keyframes, motor e JSON funcionam; sem orientação na criação e sem botão se offset não for explícito (INS-021). Efeito no jogo não validado. |
| Propriedades vinculadas a animação | Com defeito conhecido | 12.log (INS-002 e INS-021). Setas recusam corretamente; arraste, alça e Posição X destroem o vínculo. |
| Propriedades de label (text, font_size, font_scale_factor) | Implementada e validada | 13.log h, 15.log: grava e atualiza a prévia. |
| Texto e fonte de botão herdado | Com defeito conhecido | 15b.log, 15d log, 15c.log, 16.log (INS-009 e INS-010). |
| Seção Texto e tipografia e Ajustar texto ao botão | Ausente, mas necessária | 15.log: 0 ocorrências na interface; nenhum resultado em src (FID-001 Pendente). |
| Tipo de fonte (font_type) | Parcial | 15c.log: só pelo editor avançado; não aparece em Adicionar propriedade (INS-018). |
| Busca no Inspector | Implementada e validada | 17.log a: filtra para a linha offset. |
| Ajuda contextual | Parcial | 20.log: tooltips existem; o livro chama shell.openExternal (main.cjs:84), sem abrir nada dentro do app. Meu clique pode ter aberto o navegador padrão. |
| Salvar: campo, motor e arquivo | Implementada e validada | 17b-save.mjs: 10%+3px igual no campo, no arquivo e na cena persistida (x=115). |
| Valor exibido = motor = exportação em todos os casos | Com defeito conhecido | INS-007 (prévia fantasma), INS-009 (cópia protegida), INS-011 (%x/%y) e INS-012 (Posição X de filho). |
| Editor avançado do controle | Parcial | 15c.log: font_type grava pelo campo; demais campos não exercitados. |
| Anexar a um grid/stack irmão | Implementada, mas não validada | Botão visto em 06, fluxo não executado. |

## Animações (seção 6.4, fluxo E): timeline, keyframes, easing, interpolação, prévia, ida e volta do JSON, exportação e ciclo com o controle

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Entrar no modo Animação pela aba | Implementada e validada | Clique real em #animations-tab abre lista, timeline e Inspector sem alterar o JSON. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/01-primeiro-contato.mjs e 01c-modo-animacao.png na mesma pasta. |
| Criar animação por preset com pacote aberto | Implementada e validada | Fade Aparecer: 5 cliques até o JSON, 6 até tocar. Saída {anim_type:alpha,duration:0.3,from:0,to:1,easing:out_cubic,resettable:true} e alpha:@motion.quadro_anim_alpha. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/06-fluxo-e.mjs, 06a-fade-cri… |
| Criar animação em instalação limpa sem pasta aberta | Com defeito conhecido | Diálogo fica aberto com erro técnico. Ver ANIM-03. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/04-instalacao-limpa.mjs. |
| Deslocamento simples por arraste na prévia (Auto-key) | Implementada e validada | Selecionar, +, Criar e aplicar, arrastar: 4 ações já no modo, 5 contando a aba. Resultado from [0,0], to [40,20]. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/06e-deslocamento-arrastado.png. |
| Fade personalizado, estado inicial e final claros para usuário novo | Parcial | Sem preset os dois keyframes nascem iguais (1 para 1), a prévia não muda e são cerca de 10 ações. Timeline não mostra rótulos de início e fim nem valores, só tooltip. Ver ANIM-26. |
| Ícone Animar no Inspector de Design | Parcial | Funciona em offset: abre o modo e cria a faixa. alpha não aparece no Inspector enquanto a propriedade não existe, então um fade não começa por ali. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/32-misc.mjs. |
| Keyframes: adicionar, remover, mover, duplicar, copiar, colar | Implementada e validada | Duplo clique, tecla K, botão, menu, Delete, arraste, Ctrl+D, Ctrl+C e Ctrl+V com mouse e teclado reais. O primeiro keyframe fica protegido. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/10-keyframes.mjs. |
| Seleção múltipla e arraste de keyframes | Parcial | Ctrl+clique, arraste e Ctrl+A funcionam; o arraste só foi exercitado com um keyframe restante selecionado. Marquee e Shift não foram testados. Ctrl+A e Delete recusa com mensagem de limite. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/31-ca… |
| Escolher easing (select do Inspector e grade de curvas) | Implementada e validada | Grade com 31 curvas pelo menu do keyframe gravou in_out_back no JSON; o select do Inspector trocou in_out_expo por out_cubic. Descoberta é fraca, ver ANIM-26. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/10c-curvas.png, 33-oficial-editar.mj… |
| easingNames comparado a samples e documentação | Implementada e validada | src/ui-constants.js tem 32 valores, o mesmo conjunto da wiki. Samples: 14 valores, 121 usos: linear 63, out_cubic 24, in_expo 11, in_quart 6, in_quint 5, out_expo 2, in_sine 2, in_out_back 2, out_sine 1, out_bounce 1, out_back 1, in_out_expo 1, in_out_circ 1,… |
| anim_type comparado a samples e documentação | Implementada e validada | animationKinds tem os 9 tipos da wiki. Samples com anim_type literal: alpha 54, offset 42, flip_book 34, wait 30, size 7, color 3, aseprite_flip_book 2, uv 1; mais 8 definições herdadas; clip só na documentação. |
| Curvas da prévia | Parcial | 29 de 31 iguais às funções de easings.net; extremos corretos em todas. in_out_back e in_out_elastic divergem (ANIM-14). spring usa prévia linear, com aviso na interface. Nada comparado ao jogo. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/1… |
| Scrub, Home, End e campo de tempo em segundos | Implementada e validada | Arraste na régua até 2 s, campo 1 s, Home e End corretos. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/15-transporte.mjs. |
| Unidade em frames | Com defeito conhecido | Enter funciona; sair clicando fora ou clicar na régua com foco no campo erra o tempo. Ver ANIM-18. |
| Zoom (controle deslizante, Ctrl+roda, Ajustar tempo) | Parcial | Ctrl+roda e Ajustar tempo funcionam, mas o zoom não se ajusta depois de criar. Ver ANIM-22. |
| Play, pausa, parar, loop de prévia | Parcial | Espaço e botão funcionam. Relógio medido no renderer anda em tempo real (E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/30-relogio.mjs). Loop de prévia funciona. Rótulo do botão fica errado, ver ANIM-21. |
| Undo e redo | Implementada e validada | Ctrl+Z e Ctrl+Y corretos em criação, arraste, delete e Loop; a faixa some e volta. Com foco em campo do Inspector, Ctrl+Z não desfaz o documento. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/27-layout-undo.mjs. |
| Salvar | Implementada e validada | Ctrl+S com foco na timeline grava as definições no arquivo; lido do disco em 06-fluxo-e.mjs. Comentários do arquivo oficial foram preservados em 33-oficial-editar.mjs. |
| Exportar pasta | Parcial | Exporta as animações, mas sem validá-las: easing inventado sai sem aviso (ANIM-15). E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/23-diag-exportar.mjs. |
| Prévia de alpha, offset, size, color, uv e clip | Implementada e validada | Valores esperados em 0, 0,5 e 1 s, com %, %y, soma px, propagate_alpha, RGB e clip_direction. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/25-previa-tipos.mjs e 25b-t0_5.png. |
| reversible em alpha na prévia | Parcial | O preview volta corretamente (c11 em 25-previa-tipos.mjs), mas a timeline recusa o segmento reversível e manda para o editor avançado. |
| wait e atraso antes de animar | Parcial | wait isolado é criado e vai para anims. Não há como criar wait seguido de alpha na timeline. Ver ANIM-27. |
| flip_book oficial na prévia | Com defeito conhecido | Passo UV errado, looping false ignorado e congelamento no In Game. Ver ANIM-10 e ANIM-11. |
| Criar e configurar flip_book novo | Com defeito conhecido | Ver ANIM-06. |
| aseprite_flip_book | Parcial | Textura oficial Wishlist_PDP_UI abre com 30 quadros e 3 s; criação sem metadados é recusada com mensagem clara. uv mudando entre quadros não foi observado, porque os primeiros quadros têm a mesma UV. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/anima… |
| Comportamento: parar no fim e reversa espelhada | Parcial | Mirror gerou dois segmentos corretos. Parar no último frame apaga destroy_at_end (ANIM-16). |
| Comportamento Loop | Com defeito conhecido | Ver ANIM-05. Com 3 keyframes (preset Pulsar) a cadeia é gerada. |
| Reproduzir por evento e teste no In Game | Implementada e validada | Botão aciona o fade, com reinício no segundo clique, somente em simulação. Cria cópia button_action_botao e deixa a original sem uso, como documentado. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/29-evento.mjs. |
| Ida e volta das animações oficiais | Parcial | 181 definições: 113 recusadas (67 duração com variável ou zero, 35 cadeia de tipos mistos, 10 loop ou salto, 1 ausente). Das 68 aceitas, 8 não recompilam por $ ou falta de from/to e 7 mudam frame_step ou initial_uv; 53 voltam iguais. Referências foram montada… |
| Vínculo controle e animação (anims e propriedade) | Com defeito conhecido | Ver ANIM-01, ANIM-02, ANIM-04 e ANIM-08. |
| Excluir animação e remover vínculo | Com defeito conhecido | Ver ANIM-02. Definição compartilhada e fontes externas são listadas no diálogo. |
| Cadeias next e definições herdadas ao salvar | Com defeito conhecido | Ver ANIM-07. |
| Duplicar animação | Parcial | Cria nome_copy sem vincular. A mensagem antiga continua na barra de status. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/11-ciclo-controle.mjs. |
| Copiar e colar animação | Com defeito conhecido | Ver ANIM-17. |
| Renomear animação | Com defeito conhecido | Ver ANIM-24. |
| Aplicar definição existente | Parcial | A seleção só adiciona faixa; Aplicar ao controle é que vincula. Ver ANIM-23. |
| Editor avançado de definição | Implementada e validada | Mudou easing de m.dest preservando destroy_at_end. Exige valor em JSON com aspas e não lista definições herdadas (ANIM-23). E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/21-compartilhada.mjs. |
| Definição compartilhada por dois controles | Parcial | Pela aba Animação a edição vale para todos; pela aba Propriedades cria cópia (comportamento documentado). Nenhuma mensagem avisa qual dos dois ocorreu. 21-compartilhada.mjs. |
| Marcadores de tempo | Implementada e validada | Marcador criado em 0,2 s. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/35-duas-animacoes.mjs. |
| Recolher e maximizar timeline | Implementada e validada | Alternam e voltam. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/32-misc.mjs, 32c-recolhido.png, 32d-maximizado.png. |
| Documento só com definições e _ui_defs.json | Implementada e validada | Sem controles, a faixa aparece como Sem controle. Em _ui_defs.json a aba fica desabilitada. 32-misc.mjs. |
| Janela pequena | Parcial | Funciona, mas a prévia e a timeline ficam apertadas. Ver ANIM-30. |
| Campos nativos preservados no JSON | Implementada e validada | start_event, end_event, $x|default e demais campos voltam em native; frame_step e destroy_at_end são as exceções (ANIM-09, ANIM-16). 08-roundtrip-oficial.mjs, 33-oficial-editar.mjs. |
| Campos nativos simulados na prévia (start_event, activated, destroy_at_end, scale_from_starting_alpha) | Ausente, mas necessária | Ver ANIM-28. |
| Diagnóstico de definições de animação | Ausente, mas necessária | Só existe a regra de eventos iguais em src/validation.js:20. Ver ANIM-15. |
| Mudança de layout com JSON editado em paralelo | Implementada, mas não validada | O modo Dividido abre com a animação ativa (32g-dividido.png), mas digitar no Monaco enquanto a timeline está aberta não foi exercitado. |
| Desempenho | Parcial | Cadeia de 300 segmentos: abrir 1,3 s, tocar a 18 ms por quadro (p50), commit 1,6 a 2,8 s. Ver ANIM-31. E:/Claude/Projetos/Bedrock-UI-Manager/artifacts/audit/animacoes/38-desempenho.mjs. |
| src/animation-timeline-tools.js | Obsoleta ou redundante | Nenhum import em src, test ou scripts da raiz. Ver ANIM-32. |
| Testes unitários de animação | Parcial | node --test em test/animation*.test.js, easing-catalog e timeline*: 54 testes, 53 passam. Ver ANIM-33. |

## UX geral, primeiro contato e erros (seções 7, 10, 16; fluxos A e G; auditoria de nome)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Janela de boas-vindas (perfil novo) | Parcial | Abre sobre a Início, com idioma e 3 saídas funcionando (01-primeiro-contato.mjs, shots/01-abertura-perfil-novo.png). Título ainda diz 'Bedrock UI Studio — Private Beta'. O toast de samples não encontrados fica escondido pelo modal. |
| Tela Início (Home) | Implementada e validada | 9 ações clicadas com mouse real em perfil novo, todas levam ao destino certo (32-home-acoes.mjs, shots/06-home-apos-explorar.png, 06-home-1280.png, 21-claro-home.png). Busca de recentes e alternar lista/grade funcionam (40-recentes.mjs). |
| Tutorial inicial de 12 passos | Parcial | Avança e persiste (02-tour.mjs), mas é só leitura; ver UX-20. |
| Documento bem_vindo.json | Com defeito conhecido | Sem base: tabuleiro magenta e 5 alertas (shots/02-apos-tour.png). Ver UX-18. |
| Seção 7: o usuário descobre como começar? | Parcial | Sim pela Início ('UI vazia', 'Abrir arquivo', 'Abrir pack'). Depois disso a tela não sugere próximo passo e a primeira seleção dá erro sem base (UX-01). |
| Seção 7: os nomes são compreensíveis? | Parcial | Confusos: 'Simular # / $', 'Raiz', 'Action Form por título', 'Contextos da UI / Screen Contents', 'Prefixo virtual', 'Editar > ↶'. Quatro palavras para o mesmo conceito: addon, pack, Resource Pack, projeto. Ver UX-21 e UX-26. |
| Seção 7: salvar, exportar e aplicar são distinguíveis? | Com defeito conhecido | Não. Existem Salvar, Salvar no original, Salvar todos, Exportar cópia, Exportar UI e dependências, Exportar render e Exportar pack (este só dentro de Recursos), além de 'Aplicar texto ao JSON'. Não há 'Salvar como'. Ver UX-22. |
| Seção 7: sabe quando há alterações não salvas? | Com defeito conhecido | Parcial: ● na aba só após edição visual, some ao digitar no JSON; status de 10 px; título da janela nunca muda (14-dirty-e-atalhos.mjs). Ver UX-07. |
| Seção 7: há opções demais? | Parcial | Sim. 82 itens de menu, 84 controles visíveis na tela principal, 109 controles e 2713 px de altura no Inspector de um label simples (38-desabilitados.mjs). Ver UX-21 e UX-23. |
| Seção 7: quantos cliques por tarefa | Implementada e validada | Medido no app: criar UI 1; desenhar painel 2; salvar 1 + diálogo; desfazer 1; tema 1; exportar pasta 3 + diálogo; exportar ZIP 3 + diálogo (fica em Recursos > Recursos); importar imagem 3 + digitar caminho + diálogo; trocar layout pelo menu 3 + rolagem em 77 … |
| Seção 7: erros são úteis? | Com defeito conhecido | Poucos. Bons: 'Falta fechar um objeto', 'O arquivo foi alterado fora do editor', 'Esta raiz depende de definições ausentes'. Crus: TypeError, ENOENT, EPERM, 'invalid zip data', 'fetch failed', 'CloseBraceExpected'. Ver UX-02 e UX-13. |
| Menu Arquivo (12 itens) | Parcial | Todos clicados, com e sem base. 'Exportar UI e dependências' falha sem base (UX-01). Sem 'Fechar arquivo', 'Sair' e 'Salvar como'. Ícones genéricos repetidos (shots/04-menu-Arquivo.png). |
| Menu Editar (3 itens) | Com defeito conhecido | Itens rotulados só com ↶ e ↷ (shots/04-menu-Editar.png). Faltam Copiar, Colar, Duplicar e Excluir. Ver UX-11. |
| Menu Exibir (23 itens) | Com defeito conhecido | Submenu 'Exibir' dentro de 'Exibir' abre com 77 px de altura (shots/28-exibir-expandido.png). 'Ferramentas secundárias' não muda nada na tela; 'Presets' esconde as ferramentas de desenho (36-toggles.mjs). |
| Menu Ferramentas (31 itens) | Parcial | Todos abrem com base carregada. Sem base, 6 inserções e 4 ferramentas dão TypeError. Menu fica aberto atrás do modal nos itens do submenu (shots/walk-fresh-53.png). |
| Menu Recursos (6 itens) | Parcial | 'Exemplos Bedrock' mostra ENOENT com caminho pessoal; 'Variáveis e Definições' falha sem base; 'Editor de texturas' abre seletor chamado 'Texturas'. |
| Menu Ajuda (7 itens) | Parcial | Funcionam, mas 'Ajuda > Ajuda' é aninhado e 'Reportar problema' fecha por um botão 'Pular tutorial' (shots/walk-fresh-82.png). |
| Barra de atividades lateral (6 botões) | Parcial | Todos respondem (15-rail-config.mjs). 'Pesquisar arquivos' faz o mesmo que 'Explorador'; ícone de git para 'Arquivos abertos e alterações'. |
| Barra de ferramentas e rótulos | Parcial | Tooltips presentes. 'Mostrar rótulos' exibe '+ + Novo', '↶ ↶' e '↷ ↷' (shots/walk-vanilla-27.png). |
| Abas de documento | Com defeito conhecido | Sem destaque da aba ativa, sem botão de fechar, botão direito fecha na hora. Ver UX-08 e UX-17. |
| Painel Diagnósticos | Com defeito conhecido | Mostra a lista do documento anterior (35-diag-obsoleto.mjs). Ver UX-03. |
| Barra de status | Parcial | Sempre verde, 10 px, mensagem presa em In Game. Ver UX-16. |
| Notificações (toast) | Parcial | Aparecem, somem em 6,5 s, não têm histórico nem como fechar. Ver UX-13. |
| Configurações | Parcial | Abre, fecha com Esc, tema aplicado. Rótulos colados e caixas altas (shots/15-config.png). Persistência de cada opção não validada. |
| Tema claro | Parcial | Legível, mas ✓ invisível (UX-10), aba ativa igual, status com 3,67:1 (21-1920-tema.mjs, shots/21-claro-animacao.png). |
| Tema escuro e contraste | Implementada e validada | Nenhum texto abaixo de 4,5:1 na tela principal (21.log). |
| Resolução 1920x1080 | Implementada e validada | Sem cortes além dos defeitos gerais (shots/21-1920-inspector.png). |
| Resolução 1280x720 | Parcial | Usável, com corte da prévia e rolagem nas ferramentas. Ver UX-23. |
| Atalhos de teclado | Parcial | Funcionam Ctrl+S, Ctrl+O, Ctrl+Z, Ctrl+Y, Ctrl+B, Ctrl+Shift+F, setas e Delete (14-dirty-e-atalhos.mjs). Ctrl+Shift+Z desfaz (UX-25). Ctrl+N, Ctrl+W e F1 não fazem nada. Sem lista de atalhos. |
| Foco e navegação por Tab | Parcial | Anel de foco visível, modais prendem o foco, Esc fecha menus e devolve o foco (16-teclado-foco.mjs). Clicar na árvore joga o foco para o body (UX-24). |
| Acessibilidade básica | Parcial | lang correto, maioria com nome acessível. Falhas em UX-24. |
| Fechar com alterações não salvas | Implementada e validada | Salvar e fechar, Descartar, Continuar e cancelar o salvamento funcionam sem perda (19-fechar-recuperar.mjs, 33-fechar-final.mjs). |
| Detecção de conflito de salvamento | Implementada e validada | Com alteração local, Ctrl+S recusa e preserva o disco (19.log). Sem alteração local, recarrega em silêncio. |
| Recuperação após queda | Com defeito conhecido | Funciona com 80 s, perde com 45 s (31.log, 31b.log). Ver UX-04. |
| Fluxo G: abrir arquivo inválido | Com defeito conhecido | Ver UX-02. |
| Fluxo G: corrigir e continuar | Implementada e validada | Digitar no JSON atualiza diagnóstico para 'Falta fechar um objeto', preserva prévia e salva correto (13-recuperacao.mjs, shots/13-digitou-colchete.png). |
| Abrir ZIP inválido ou sem pack | Parcial | ZIP sem pack tem mensagem boa; ZIP falso mostra 'invalid zip data' (18.log). |
| Abrir pasta sem pack | Com defeito conhecido | Ver UX-14. |
| Biblioteca Vanilla: importar pasta | Implementada e validada | Perfil novo importou a pasta e tudo passou a funcionar: 13462 arquivos, 175 s com a máquina carregada, com progresso e cancelar (23.log). |
| Biblioteca Vanilla: instalar pela internet | Implementada, mas não validada | Download real não executado (sem rede na auditoria). Falha simulada mostra 'fetch failed' (22.log). |
| Arquivos recentes | Parcial | Lista, busca e reabertura funcionam. Arquivo apagado mostra ENOENT cru e o card continua na lista (shots/40-recente-apagado.png). |
| Log técnico | Ausente, mas necessária | Não há arquivo de log. Painel 'Console · erros do aplicativo' disse 'Nenhum erro capturado' logo após um erro real (40.log). |
| Atualização automática do aplicativo | Ausente, mas necessária | Nenhum autoUpdater em main.cjs ou package.json. Só a Biblioteca verifica versões. |
| Arrastar arquivo para a janela | Ausente, mas necessária | Nenhum tratador de drop em src. Só inspeção de código, não testado com arraste do sistema. |
| Modal 'Preparando prévia' | Parcial | Fecha sozinho nos casos testados, mas Esc é bloqueado e não há Cancelar (src/app.js:259). Travamento real não observado. |
| Janela: tamanho inicial fora de telas pequenas | Implementada, mas não validada | Fixo em 1550x980 sem ajuste à área de trabalho (main.cjs:263). Sem monitor menor para confirmar. |
| Auditoria de nome: interface e identificadores | Parcial | Título da janela, marca, rodapé e Início já dizem Manager. Lista do que falta em UX-27. |
| Instalador e portátil | Implementada, mas não validada | Build proibido nesta fase. productName e artifactName já usam Bedrock UI Manager; INICIAR.cmd não acompanha (UX-28). |

## Biblioteca de documentação e sistemas auxiliares (seções 9 e 10)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Biblioteca: abrir por Ajuda e catálogo de 483 entradas | Implementada e validada | s03-book.mjs com clique real no menu; 328 propriedades, 71 bindings, 20 controles, 9 animações, 32 curvas, 21 receitas, 2 guias; 0 erros de página. |
| Biblioteca sem internet | Implementada e validada | s07-book-flows.mjs: 0 requisições http durante navegação, busca, demos e notas. Só 'Abrir fonte online' sai do app. |
| Navegação por grupos e paginação | Com defeito conhecido | Abre em #anchored_offset_value_x e a página 1 só mostra Bindings; a paginação corta as categorias. Ver BIB-08. |
| Filtro por categoria | Parcial | O select filtra, mas Bindings não traz binding_type/binding_name e Animações não traz anim_type/from/to/duration. Ver BIB-09. |
| Busca da Biblioteca | Parcial | Acentos e erro de 1 letra funcionam (âncora, opacidde). 'flipbook' e 'alfa' dão 0; 'cor' lista anchor_from antes de color. Ver BIB-10. |
| Favoritos e notas pessoais | Implementada e validada | s07: estrela, filtro de favoritos e nota digitada persistem depois de Esc e reabertura (localStorage studio-reference-personal). |
| Laboratório: JSON, Aplicar, Restaurar, alpha e âncoras | Implementada e validada | s07: JSON inválido preserva a prévia, Restaurar volta ao original, slider de alpha e grade 3x3 de âncoras atualizam o exemplo; documento do projeto intacto. |
| Demonstrações por propriedade, controle e animação | Parcial | s08-demos.mjs: 178 de 483 têm demo, sem erro de execução. 7 de 30 demos de propriedade não mudam a imagem e as 71 de binding são genéricas. Ver BIB-27. |
| Exemplos práticos (21 receitas) | Com defeito conhecido | s04, s05, s47, s48: 19 passaram (toggle, rádio, evento, cadeia, conversões, Play/Parar); fade-in e fade-out não têm efeito. Ver BIB-05. |
| Abrir exemplo no editor | Implementada e validada | s41-book-pack.mjs com toggle_visibility: cria exemplo_recipe_toggle_visibility.json válido. Só 3 de 21 receitas oferecem o botão. |
| Indexar ocorrências do workspace | Parcial | s41: com pack indexa 147 arquivos em 8 s, para no limite e o clique na origem seleciona o controle certo. Sem base, quebra (BIB-01). 'Chaves observadas' traz 9987 itens, muitos nomes de controle. |
| Abrir fonte online | Com defeito conhecido | s07 e s13: color1 dá 'Propriedade inválida.'; 319 de 399 entradas abrem URL diferente da exibida. Ver BIB-12. |
| Referências cruzadas | Ausente, mas necessária | Nenhuma entrada liga a outra; não há 'veja também' no código nem na tela. |
| Documentação contextual no Inspector | Parcial | s09-inspector-docs.mjs: há tooltip de uma linha e um botão que abre a wiki no navegador. Nada abre a Biblioteca. Ver BIB-13. |
| Documentação contextual no editor JSON (hover) | Parcial | s13-monaco-docs.mjs: hover real mostra tipo, valores e sugestão, mas repete valores poluídos e o link é só online. |
| Compatibilidade, origem e versão | Ausente, mas necessária | As 483 entradas têm compatibility=unknown e a tela não mostra status por entrada; retrievedOn e sourceSHA256 do catálogo não aparecem; a origem exibe caminho interno src/ui-schema.js. |
| Problemas comuns e diferenças preview x jogo na Biblioteca | Ausente, mas necessária | d08-search.mjs: busca por erro, problema, preview e compatibilidade dá 0. O assunto só existe na lição Fidelidade. |
| Exemplos de factories e coleções | Ausente, mas necessária | referenceExample devolve null para factory, collection_panel, screen, custom e selection_wheel. |
| Biblioteca em inglês | Parcial | s25-settings.mjs: controles traduzidos; receitas continuam em português. |
| Central de Aprendizado: lista, busca, nível, progresso e retomar | Parcial | s12 e s14: 42 lições, filtro de nível, contador e Continuar funcionam. A busca não ignora acento ('ancora' dá 0, 'âncora' dá 3) e a lição introdutória é a 8ª. |
| Exercícios de sintaxe (vírgula e delimitadores) | Implementada e validada | s14-exercises.mjs: correção com teclado real libera Concluir; contador passou para 1/42. |
| Exercício de runtime (Simular # / $) | Implementada e validada | s15-exercises2.mjs: preencher #training_caption conclui a tarefa e o label mostra o texto. |
| Exercício de referência ausente | Com defeito conhecido | s15: criar definição local conclui; ajustar a referência para um template real não conclui. Ver BIB-17. |
| Exercício do botão interativo | Com defeito conhecido | s15: o painel indicado está vazio (0 botões, 0x0 px) mesmo depois de Mostrar área. Ver BIB-16. |
| Tutorial Botão que toca uma animação | Parcial | s16 e s17: os passos batem com a tela e a aula conclui com Nova animação · Fade-in, mas o painel não muda de aparência. |
| Destaque de área das lições | Com defeito conhecido | s12-learning.mjs: 16 de 42 lições sem alvo visível; a mensagem de área recolhida continua depois do clique. Ver BIB-16. |
| Guias docs/*.md | Obsoleta ou redundante | Contagens antigas, marcas internas r18/R60, e os guias não entram no build nem são abertos pelo app. Ver BIB-20. |
| README | Com defeito conhecido | 4 links quebrados: RELATORIO-0.7.13.md e três arquivos em beta/ (pasta inexistente). |
| Visualização 3D de camadas | Implementada e validada | s20-aux-layers.mjs: Exibir > Camadas 3D; arrastar gira, roda aproxima, modos Por camada/Por controle, busca e seleção sincronizam; JSON não muda. |
| Editor de sprites / pixel art (fluxo básico) | Implementada e validada | s21, s22, s49: abrir textura, traço de 8 pixels, Undo/Redo e Salvar cópia no pack criam audit_frame_copy.png e .json. Ferramentas finas ficam na auditoria de desenho. |
| Visualizador de 9-slice | Implementada e validada | s22-aux-nine.mjs: lê bordas 4,4,4,4 do JSON da textura; presets, tamanho digitado, zoom e alça de arraste funcionam. Valor abaixo do limite é ignorado sem aviso. |
| Presets vanilla (26) e composições | Implementada e validada | s24-aux-presets-insert.mjs: todos inseridos pelo diálogo real, JSON válido, Undo funciona; capturas em sheet-24.png. |
| Layouts / templates do usuário | Implementada e validada | s42: salvar layout, salvar template, inserir com prévia, Undo; editor-library.json gravado no perfil. |
| Variáveis e Definições | Parcial | s33 e s34: abas, busca, edição de global, Undo e cadeia de origem funcionam; renomear quebra instâncias (BIB-02). |
| Bindings (Bindings / usos e Simular # / $) | Implementada e validada | s42: filtro, Localizar seleciona hud_text; simular #hud_title_text_string mostra 'Título simulado' no preview e o JSON fica igual. |
| Factories | Parcial | s35 e s43: Action Form gera os botões; stack com factory.control_name gera 5 linhas, mas com 0 campos e texto vazio. Ver BIB-21. |
| Collections | Parcial | s31-collections.mjs: grid detecta audit_items com 2 campos, edita e aplica 'Espada' sem tocar no JSON; lista mostra '0 · undefined'. |
| Sistema de busca | Parcial | s30 e s39: Explorer, árvore, Inspector, Monaco, texturas, LANG, variáveis e camadas funcionam. Não há busca global nem paleta: Ctrl+P e Ctrl+Shift+P nada fazem. |
| Configurações | Parcial | s25: valores persistem depois de reiniciar e Restaurar funciona. No tema claro a marca dos checkboxes some (BIB-23); tradução parcial (BIB-26). |
| Notificações e logs | Parcial | Toast único de 6,5 s, sem severidade nem histórico; não existe painel de log. Ver BIB-24. |
| Action Forms por título | Implementada e validada | s35-actionform.mjs: criou server_form + loja_principal, prévia correta, exportou 4 arquivos para pasta nova; o resumo traz 16 falsos avisos (BIB-22). |
| Cenários (dinâmicos, HUD, desta UI) | Implementada e validada | s44-hud-scenario.mjs: em hud_screen, 7 boss bars aparecem no preview; JSON preservado. |
| Inventário | Implementada e validada | s36 e s37: inventory_screen vanilla abre, Preencher slots detectados mostra itens, workbench abre. Sem tela de inventário, avisa corretamente. |
| Entidades (Modelos e skins) | Implementada e validada | s38-entity.mjs: skin steve.png, modelo horse_v3.geo.json e Restaurar funcionam; janela declara simulação aproximada. |
| Localização / LANG | Implementada e validada | s32-localization.mjs: Inspector abre a chave, editar + Aplicar tradução + Salvar LANG gravam o arquivo do pack de teste e o preview atualiza. |
| Perfil novo sem base vanilla | Com defeito conhecido | s10 e s45: Inspector sem propriedades e erro em seis ferramentas. Ver BIB-01. |

## Dependências, build, desempenho e testes (seções 12, 14 e 15)

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Imports usados x declarados (src, raiz, scripts, testes) | Implementada e validada | imports.mjs: nenhum import de runtime sem declaração. @electron/asar e app-builder-lib aparecem só em scripts e resolvem via electron-builder (static-checks.mjs). Os testes usam fflate e jsonc-parser declarados. |
| Dependências declaradas sem uso | Parcial | Premissa só parcialmente certa: gifenc (src/gif-encode.js), acorn (src/protocol-discovery.js) e fflate estão em uso, e CodeMirror também (src/localization-studio.js cria EditorView, main-code-editor.js usa EditorState). @lezer/highlight só aparece em import m… |
| Versões e lockfile | Implementada e validada | lock-check.mjs: 17 de 17 especificadores iguais ao pnpm-lock. Instalado: Electron 42.11.15 (Chromium 148, Node 24.19), electron-builder 26.15.3, Vite 6.4.4, Monaco 0.57.0, Playwright 1.64.1. Local: Node 26.13, pnpm 11.25.0. |
| Build Vite a partir de export limpo de HEAD | Implementada e validada | git archive + vite build --base=./ em pasta isolada: ok em 48 s, com 4 avisos de fonte não resolvida. Os 3 maiores chunks passam de 500 kB (index 1,98 MB, monaco 3,4 MB, jsonMode 654 KB), Monaco é carregado sob demanda. |
| dist atual corresponde a HEAD | Implementada e validada | static-checks.mjs: 12 assets comparados, com hashes normalizados. Só o CSS difere, e apenas na URL das fontes. Os resultados da suíte valem para o código atual. |
| Lista files do electron-builder | Implementada e validada | 05-pack-sim.mjs: app.asar montado só com build.files + fflate + jsonc-parser. Funcionaram: pack-linker, tga, archive-worker, documentation.mjs, palette-source.mjs, derived-texture com require de .mjs, resource-copy, folder-export, exportZip, vanilla-worker, r… |
| vanilla-sounds e decode-vanilla.ps1 dentro do asar | Implementada, mas não validada | Não executado de propósito: o caminho carrega fmod.dll da instalação do jogo. Estão na lista files e são lidos com fs asar-aware (só leitura de código). |
| Geração do portátil e tar.gz (build-portable.cjs, build-beta.cjs) | Implementada, mas não validada | Fora desta fase por regra. Verifiquei apenas a resolução de app-builder-lib via electron-builder, o ICO (7 tamanhos, inclui 256x256) e o release-gate. |
| Release gate 0.8 (scripts/release-gate.cjs) | Implementada e validada | Em clone local: 0.7.14-beta.3 passa sem auditar, 0.8.0 é bloqueado com a mensagem certa. Efeito colateral: scripts/audit-v08.mjs reescreve docs/development/V0.8_AUDIT.json e .md, que são rastreados. |
| INICIAR.cmd e ABRIR-CHROMIUM | Com defeito conhecido | Nomes antigos e janela vazia sem dist (BLD-11). ABRIR-CHROMIUM exige Chromium do Playwright, ausente nesta máquina. |
| Isolamento do renderer (sandbox, contextIsolation, nodeIntegration, webSecurity) | Implementada e validada | 11-security.mjs: preferências efetivas sandbox true, contextIsolation true, nodeIntegration false, webSecurity true, webviewTag false. window.require, process, module e Buffer undefined. |
| Validação de caminhos no IPC | Parcial | 18 chamadas hostis rejeitadas ou sem efeito (read, save, inspectFile, index, copyResources, exportZip, registerUi, saveProjectText, behaviorSource e outras). Nada foi criado em C:\Windows\Temp. Porém fetch em file:// contorna a lista (BLD-09). |
| CSP | Parcial | Script inline, eval e script remoto bloqueados. 'self' em file:// libera script e imagem de qualquer pasta local (BLD-09). |
| Navegação e novas janelas | Implementada e validada | location.href para file:, clique em link https e window.open: URL mantida, 1 janela. |
| Permissões de sessão, instância única, tratamento de crash | Com defeito conhecido | Notification e geolocation retornam granted (BLD-09). Segunda instância sem lock (BLD-10). Sem render-process-gone (BLD-04). |
| Rede na inicialização | Implementada e validada | Busca no código: GitHub e Lospec só por ação do usuário. Monitorei apenas o console e as falhas de requisição do renderer, sem nada externo na abertura. |
| Inicialização limpa com perfil novo | Parcial | Com perfil novo abre sem erro no console, com 1 aviso ENOENT do som. Mas sem base vanilla o Inspector quebra (BLD-01) e bem_vindo.json aparece em xadrez roxo (01-clean-start.png). |
| Perfil com arquivos danificados | Parcial | 15-corrupt-profile.mjs: recent-files e editor-library truncados são tolerados. resource-sources com null ou tipo errado trava a inicialização (BLD-18). |
| Fontes no dist e no executável | Com defeito conhecido | SHA-256 idênticos entre src/fonts e dist/assets para as 4 fontes (BLD-03). |
| Outros conteúdos do Minecraft empacotados | Implementada e validada | proprietary-scan.mjs: 0 imagens de public, dist ou src batem com as 7.889 vanilla. vanilla-in-bundle.mjs: 0 de 3.413 linhas de JSON UI e 0 de 2.993 textos de pt_BR.lang no bundle. public/branding/barrier.png não bate com a textura vanilla, mas é um ícone sem … |
| Tempo de abertura do app | Implementada e validada | 06-startup.mjs, mediana de 3: sem samples janela 754 ms e pronto 1,44 s, 548 MB. Com samples janela 553 ms e pronto 3,87 s, heap 133 MB, 934 MB de working set, 13.461 arquivos. Com carga. |
| Abertura de telas grandes | Implementada e validada | 07-run1.txt, com carga. Pack de samples 2,66 s. Até fechar o modal: store_common 1,87 s, play_screen 2,15 s, inventory_screen 2,87 s (841 controles), start_screen 2,77 s. A preparação em segundo plano vai até 20 s, sem travar a interface. |
| Latência de arraste | Parcial | Com mouse real, durante o arraste p50 4 ms, p95 7 ms, 841 controles. Ao soltar há congelamento (BLD-14). |
| Memória ao alternar documentos | Implementada e validada | 08-run.txt: 120 trocas com clique real, heap 147,2 para 147,9 MB, nós e listeners estáveis (11.516 e 2.514). JSON/Visual 36 vezes: heap 177,6 para 178,2 MB. Animação/Design 16 vezes: 73.425 nós estáveis entre os dois pontos, sem crescimento. |
| Memória ao abrir e fechar documentos | Implementada e validada | 08b-run.txt: 30 ciclos em anvil_screen, heap 113 a 117 MB, 457 listeners constantes. Referência, Camadas e Variáveis 10 vezes cada, sem acúmulo de diálogos (11 sempre). |
| Watchers, timers e observers | Implementada e validada | process.getActiveResourcesInfo: FSEventWrap fica em 2. Os 4 setInterval têm clearInterval. ResizeObservers com disconnect na maioria (leitura de código). Nenhum crescimento nas medições acima. |
| Scripts de benchmark | Parcial | benchmark-core e benchmark-variables rodam. benchmark-open e benchmark-ui rodam só com samples visíveis: no repositório, nesta máquina, benchmark-open falha ao procurar anvil_screen.json. Resultados em artifacts/audit/build/perf-benchmarks. |
| Testes .test.js | Parcial | repo-unit.tap: 583 testes, 572 pass, 7 fail, 4 skip, confirmado. Causa dos 7 confirmada: spire_of_echoes 3, pack.name 3, OreUI_API_RP 1. Não alteram arquivos rastreados. Em export limpo são 8 falhas (BLD-06). |
| Suíte de interface | Com defeito conhecido | Baseline 58 pass, 188 fail. Com samples 145 pass, 99 fail, 2 travados. Triagem por teste em artifacts/audit/build/ui-triage.json (BLD-05). |
| Scripts npm test:ui, test:features, test:web | Com defeito conhecido | test:ui falha em test/ui-smoke.js:21 (espera 'Bedrock UI Studio'). test:features falha em test/features-ui.js:30 (#archive oculto). test:web exige Chrome, ausente aqui. |
| CI, lint e normalização | Ausente, mas necessária | Sem .github, ESLint, .editorconfig, .gitattributes e engines (BLD-19). |

## lacunas

| Funcionalidade | Classe | Evidência |
| --- | --- | --- |
| Seção 10: Gerenciamento de projetos | Parcial | Nenhuma auditoria era dona deste sistema. a03: trocar de pack com abas sujas não perde nada, cada aba salva no pack certo e Salvar e fechar gravou 3 arquivos corretamente. Faltam Novo pack, Fechar pack e restaurar sessão. Ver LAC-06, LAC-07 e LAC-08. |
| Seção 10: Arquivos recentes | Parcial | Coberto por dados e ux, com lista velha em TEX-05. Sem execução nova aqui. |
| Seção 10: Navegação entre abas | Parcial | a04: 200 passos e 17 trocas rápidas terminaram na aba certa, sem mistura de texto. a11: LAC-11. a03: abas homônimas são idênticas. Troca rápida mostra o toast Preparação cancelada (5 e 14 vezes). |
| Seção 10: Explorador de recursos | Parcial | Abrir e navegar funcionam e o nome do pack aparece no topo da lista. |
| Explorador: criar, renomear e excluir arquivos | Ausente, mas necessária | Lido em src/app.js:669-687: as linhas só abrem arquivo ou editor de textura. |
| Seção 10: Sistema de assets | Com defeito conhecido | Coberto por texturas (TEX-02 a TEX-07). |
| Seção 10: Hierarquia de elementos | Parcial | Coberto por desenho (DES-10, DES-20). |
| Seção 10: Inspector | Com defeito conhecido | Coberto por inspector. Novo: LAC-04. |
| Seção 10: Editor de código JSON | Parcial | a04: 32 digitações reais em 5 abas sem mistura. DADOS-09 continua. |
| Editor JSON: Localizar, Substituir e hover de textura | Implementada, mas não validada | Nenhuma auditoria executou, e eu também não. |
| Seção 10: Editor visual | Com defeito conhecido | Coberto por desenho (DES-01 a DES-07). |
| Seção 10: Preview | Parcial | Coberto por fidelidade, sem comparação com o jogo. |
| Pack parcial: mesclagem com vanilla na prévia | Implementada e validada | a07: override só de size mantém type stack_panel (240x135), alpha entra por propriedade e modifications insere o logo. O arquivo parcial só oferece como raiz os controles que declara. Arquivo só com chave pai/filho abre vazio com mensagem genérica (a18). |
| Pack parcial: editar controle herdado | Com defeito conhecido | a09, a10, a18 e a19. Ver LAC-02 e LAC-03. |
| Seção 10: Visualização 3D de camadas | Implementada e validada | Validado por biblioteca. Sem execução nova. |
| Seção 10: Editor de sprites | Parcial | Fluxo básico por biblioteca e TEX-01. Lido: derived-texture.cjs grava com flag wx, então não sobrescreve original. |
| Seção 10: Visualizador de 9-slice | Implementada e validada | Validado por biblioteca. Sem execução nova. |
| Seção 10: Timeline e animações | Com defeito conhecido | Coberto por animacoes. ANIM-01 tem a mesma raiz de LAC-02. |
| Seção 10: Editor externo | Com defeito conhecido | Coberto por texturas (TEX-08, TEX-09). |
| Seção 10: Importação de Resource Packs | Parcial | Coberto por dados. a13 importou MCPACK com worker dentro do asar. |
| Importação: ZIP e brarchive com caminhos hostis (brarchive.cjs) | Implementada e validada | a08 com os módulos reais: 10 de 11 nomes hostis recusados (o 11º, ui/CON.json, foi extraído sem dano), 6 níveis de ZIP recusados, colisão de caixa recusada. brarchive com travessia, truncado e offset fora do arquivo recusados. |
| Seção 10: Exportação de JSON UI | Com defeito conhecido | Coberto por dados. Novo: LAC-05 e LAC-07. |
| Exportação de texturas para pasta e ZIP | Implementada e validada | a01: textures/ui/logo.png saiu na pasta e no MCPACK. a02: textura vanilla ficou como referência externa. Sidecar não testado. |
| Exportação de animações | Implementada e validada | a01: definição e vínculo saíram na pasta e no ZIP. a02: arquivo exportado idêntico ao salvo e cena igual ao reabrir em outro processo. |
| Seção 10: Bindings | Parcial | Visualização e simulação validadas por biblioteca. Edição por connection-editor e binding-relation-dialog sem teste funcional. |
| Seção 10: Variables | Parcial | Coberto por biblioteca (BIB-02). |
| Seção 10: Factories | Parcial | Coberto por fidelidade (FID-12) e biblioteca. |
| Seção 10: Collections | Parcial | Coberto por biblioteca (BIB-21). |
| Seção 10: Templates e presets | Implementada e validada | Validado por biblioteca e desenho. |
| Seção 10: Histórico de edição | Implementada e validada | a04: pilhas restauradas iguais depois de fechar e reabrir ([33,0,20,49,0] e [0,14,26,29,19]), sem conflito. Custo em DADOS-20. |
| Seção 10: Undo e redo | Parcial | a04: 52 rodadas de undo e redo voltaram a textos conhecidos. a19: LAC-03 mostra Ctrl+Z no documento errado. |
| Seção 10: Sistema de busca | Parcial | Coberto por biblioteca. Sem busca global. |
| Seção 10: Atalhos de teclado | Parcial | Coberto por ux (UX-06, UX-25). LAC-04 é novo. |
| Seção 10: Configurações | Parcial | Autosave exercitado em a04. As demais opções não têm teste de efeito. |
| Seção 10: Logs | Ausente, mas necessária | Sem autoUpdater e sem gravação de log em main.cjs ou io.cjs (grep). Notificações em BIB-24. |
| Seção 10: Atualização do aplicativo | Ausente, mas necessária | Grep sem autoUpdater. Só existe check-updates da Biblioteca Vanilla. |
| Biblioteca Vanilla pela internet | Implementada, mas não validada | Bloqueado pela regra de rede. Lido: instala em pasta nova e não apaga a biblioteca ativa. |
| Seção 10: Executável empacotado (win-unpacked) | Implementada e validada | a13 no primeiro .exe executado: app.isPackaged true, perfil bedrock-ui-studio, fontes, Monaco, salvar, exportar pasta e ZIP, importar MCPACK e Biblioteca, com 0 erros. Comando: electron-builder --win dir com directories.output, electronDist, electronVersion, … |
| Seção 10: Instalador portátil e tar.gz | Implementada, mas não validada | Não gerados. Só a pasta desempacotada foi testada. |
| Fluxo A: Primeiro contato | Parcial | Coberto por ux. |
| Fluxo B: Criação de interface | Parcial | Coberto por desenho (DES-03, DES-04). |
| Fluxo C: Edição | Parcial | Coberto por desenho e inspector. LAC-03 e LAC-04 afetam Excluir e Salvar. |
| Fluxo D: Recursos externos | Com defeito conhecido | TEX-08 continua. |
| Importar imagem pela janela Recursos | Implementada e validada | a01: copiou para o pack e aplicou ao controle selecionado. Antes estava nao_validado. |
| Fluxo E: Animações | Parcial | Coberto por animacoes. a01 fechou salvar e exportar no caso simples. |
| Fluxo F: JSON UI existente | Com defeito conhecido | Dados validou pack completo. Com pack parcial, o formato que a Wiki recomenda, ver LAC-02 e LAC-03. |
| Fluxo G: Erros e recuperação | Com defeito conhecido | UX-02, UX-03 e UX-04 continuam. |
| Fluxo H: Uso prolongado | Implementada e validada | a04 em projeto com ui/ e textures/ui oficiais: 200 passos, 2 sementes, 5 abas grandes, 19 sequências de Ctrl+S segurado e autosave de 5 s na semente 21. Nenhuma mistura entre abas, disco igual ao documento depois de salvar e memória estável de 1,4 a 1,8 GB. E… |
| Seção 24: Objetivo final do zero até usar no jogo | Com defeito conhecido | a01 e a02. Com pack pronto o caminho até exportar funciona, exceto LAC-05. Sem pack, LAC-06. Sem validação no jogo. |
| Seção 13: Validação no Minecraft | Implementada, mas não validada | Proibido nesta fase. Bateria pronta em artifacts/audit/fidelidade/native-battery, não executada. |
| Seção 21: Perfil antigo depois da renomeação | Implementada e validada | main.cjs:3 fixa bedrock-ui-studio. a13 confirmou o nome no empacotado, e a pasta real do perfil usa esse nome. Migração não é necessária. |
| Salvar sem base vanilla | Implementada e validada | a14: Ctrl+S gravou JSON solto, documento novo e arquivo de pack no estado padrão desta máquina. |
| Referência circular e crescimento exponencial | Implementada e validada | a15: 8 casos abriram em até 1,8 s, sem travar, e salvaram. O limite de 5.000 controles segurou o caso de 6 elevado a 12. |
| Fechar aba suja | Implementada e validada | a11: botão direito pede confirmação e Cancelar mantém a aba. |
| Ida e volta de .lang | Implementada e validada | a20 no modelo real: en_US e pt_BR mudam 1 linha só, undo devolve o original, e BOM, CRLF, comentário e EOL misto ficam intactos. Interface da Localização coberta por biblioteca. |
| Renomear símbolo entre arquivos | Parcial | Lido: symbol-rename.js recusa vanilla e arquivo desatualizado. Só a renomeação de variável foi executada (BIB-02). |
| resource-copy.cjs | Parcial | Lido: grava com wx e recusa conflito. Não executado por mim. |
| Durabilidade contra queda de energia | Implementada, mas não validada | Lido em io.cjs:16-18: sem fsync antes do rename. Não testável aqui. |
| Versão de navegador (browser-platform.js) | Implementada, mas não validada | Implementação paralela de salvar e exportar, sem teste nesta rodada. |
| Exportar render PNG e GIF | Implementada, mas não validada | A auditoria ux só abriu o diálogo. |
| Seção 12: Testes visuais de regressão | Ausente, mas necessária | Não há referência automatizada de capturas. A suíte de interface está em BLD-05. |
