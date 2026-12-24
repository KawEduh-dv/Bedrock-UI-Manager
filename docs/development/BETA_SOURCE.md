# BEDROCK UI STUDIO — BETA FINAL: CORREÇÃO UNIVERSAL, EDITOR VISUAL COMPLETO, ANIMAÇÕES, HOVER, INTERAÇÕES, POCKET E FIDELIDADE

## MISSÃO

Continue o desenvolvimento do Bedrock UI Studio **exatamente do estado atual do repositório**. Não recomece, não descarte implementações e não duplique funcionalidades.

Esta é a preparação da última beta desta etapa. Quero o máximo de funcionalidade real com o mínimo de complexidade desnecessária.

**Prioridades, nesta ordem:**

1. Corrigir crashes, travamentos, FPS e exportação inválida.
2. Melhorar a fidelidade ao Minecraft.
3. Corrigir ferramentas existentes.
4. Completar animações e interações visuais.
5. Implementar recursos de hover, slots dinâmicos e variantes Pocket.
6. Organizar a interface e o Inspector.
7. Testar tudo e gerar o executável beta.

Antes de alterar qualquer código, inspecione Git, alterações pendentes, testes e tarefas parcialmente concluídas. Preserve todo o trabalho existente.

## 1. USAR A BEDROCK WIKI COMO BASE TÉCNICA

Estude prioritariamente:

- https://wiki.bedrock.dev/json-ui/json-ui-documentation
- https://wiki.bedrock.dev/json-ui/json-ui-intro
- https://wiki.bedrock.dev/json-ui/buttons-and-toggles
- https://wiki.bedrock.dev/json-ui/dynamic-content-generation
- https://wiki.bedrock.dev/json-ui/modifying-server-forms
- https://wiki.bedrock.dev/json-ui/aseprite-animations

Compare com os arquivos vanilla de `Mojang/bedrock-samples` correspondentes à versão-alvo.

Crie um catálogo interno estruturado por versão contendo:

- Tipos de controle.
- Propriedades aceitas.
- Tipo esperado de cada valor.
- Valores enumerados.
- Valores padrão documentados.
- Bindings.
- Variáveis.
- Eventos.
- Animações.
- Dependências.
- Exemplos.
- Restrições de runtime.
- Recursos desconhecidos ou insuficientemente documentados.

Esse catálogo deve alimentar simultaneamente:

- Autocomplete.
- Inspector.
- Presets.
- Editor de animações.
- Editor de ações.
- Diagnósticos.
- Tutorial.
- Ajuda contextual.

Não mantenha listas contraditórias em diferentes partes do aplicativo.

Não declare que uma propriedade funciona em todas as versões apenas porque consta na wiki.

### Documentação integrada

Adicionar **Ajuda → Documentação JSON UI**.

No Inspector e no editor JSON, oferecer **Abrir documentação desta propriedade** com link para a seção pertinente.

Abrir no navegador ou visualizador adequado, sem bloquear o Studio.

## 2. AUTOCOMPLETE REALMENTE CONTEXTUAL

Melhorar o editor para sugerir:

- Propriedades válidas para o tipo selecionado.
- Tipos de controles.
- Anchors.
- Easing.
- `anim_type`.
- Bindings conhecidos.
- Eventos disponíveis.
- `button_mappings`.
- Namespaces.
- Definições.
- Texturas indexadas.
- Variáveis.
- Arquivos registrados.
- Referências de animação.
- Valores enumerados.

Ao escrever `"anchor_from": "` oferecer os anchors válidos.

Ao escrever `"texture": "` pesquisar texturas disponíveis com miniatura.

Ao escrever `"anims": ["` sugerir animações existentes.

Ao escrever `"type": "` sugerir tipos de controles.

**Não abrir automaticamente a lista de propriedades só por digitar uma vírgula.** Ativar sugestões automáticas quando o usuário começar uma chave entre aspas ou entrar em um valor contextual apropriado. Manter Ctrl+Espaço.

Mostrar explicação, tipo esperado e documentação.

Preservar navegação por Ctrl+clique, destaque de erros e edição fluida.

## 3. TOOLTIP / PAINEL DE HOVER PARA QUALQUER CONTROLE COMPATÍVEL

Quero uma ferramenta visual para adicionar uma descrição semelhante ao tooltip de itens do inventário.

No Inspector e no menu de botão direito:

**Adicionar → Tooltip / Painel de hover**

Permitir configurar:

- Texto literal ou chave `.lang`.
- Background.
- Textura.
- Cor.
- Fonte.
- Tamanho.
- Padding.
- Distância do cursor ou controle.
- Direção preferencial.
- Tempo antes de aparecer, se representável.
- Visibilidade.
- Animação de entrada e saída, quando compatível.
- Conteúdo composto: imagem, título e descrição.

### Compatibilidade

Utilize controles reais, estados de hover, templates e `hover_text_renderer` quando aplicáveis.

Se um controle não oferecer hover nativo utilizável, investigue a composição apropriada através de um contêiner interativo compatível.

Não exporte eventos inventados.

Diferencie:

- Tooltip nativo compatível.
- Tooltip customizado através de composição válida.
- Tooltip simulado no Studio.
- Contexto sem hover disponível, como determinadas interações por toque.

Testar mouse, controle e Pocket quando apropriado.

O tooltip não deve sair da viewport sem necessidade nem interceptar o clique no controle de origem.

## 4. EDITOR VISUAL DE AÇÕES E VÍNCULOS

Quero ligar botões, inputs, toggles, checkboxes, radios, sliders e outros controles aos comportamentos realmente disponíveis.

No Inspector:

**Interações → + Nova conexão**

Exemplos desejados:

- Botão pressionado → iniciar animação.
- Toggle ligado → trocar textura.
- Checkbox marcado → alterar visibilidade.
- Botão pressionado → alterar cor.
- Estado de controle → modificar alpha.
- Binding atualizado → modificar texto.
- Evento compatível → alterar aparência ou offset.

Criar um editor de relações:

**Controle origem → Evento/estado → Propriedade/controle destino**

Oferecer seleção visual dos destinos na Hierarquia.

### Fundamental

Descobrir quais ações podem ser representadas por:

- `button_mappings`.
- IDs de botão disponíveis.
- `bindings`.
- Variáveis.
- Estados de toggle.
- Templates.
- Eventos e referências de animação.
- Propriedades compatíveis.

A wiki mostra um caso de botão acionando uma animação com `$pressed_button_name` e `play_event`. Utilize exemplos comprovados como base para testes.

**Não assuma que qualquer botão pode modificar arbitrariamente qualquer propriedade no runtime.**

Classificar cada conexão como:

- Funciona em JSON UI.
- Exige binding/contexto.
- Exige integração externa.
- Somente simulação.

Gerar dependências necessárias ou mostrar claramente a configuração faltante.

Testar os presets individualmente no Minecraft quando houver acesso.

## 5. FECHAR UMA UI APÓS UM TEMPO

Investigue uma opção:

**Comportamento → Fechar após X segundos**

O usuário escolheria:

- Duração.
- Evento inicial.
- Reiniciar contagem quando aplicável.
- Ação ao terminar.

Pesquise cuidadosamente os mecanismos nativos de animação, eventos de tela e botões documentados.

**Não confunda ocultar o painel com fechar a Screen real do Minecraft.**

Só disponibilize **Fechamento automático compatível com JSON UI** caso consiga comprovar uma implementação válida para a versão e o contexto.

Se JSON UI puro não permitir fechar essa tela, explique a limitação, mantenha como alternativa a ocultação visual quando compatível e não exporte uma ação fictícia.

## 6. BOSSBAR, RAID E HUD DINÂMICO

Revisar a descoberta universal dos cenários.

Ao abrir HUD, identificar controles e bindings reais para:

- Bossbar.
- Raid, quando disponível.
- Nível de experiência.
- Barra de experiência.
- Vida.
- Armadura.
- Fome.
- Oxigênio.
- Hotbar.
- Estados dinâmicos.

A bossbar deve ser visualizável mesmo sem um chefe real conectado ao Studio, por meio de cenário de teste que fornece os dados esperados.

Oferecer nomes, progresso, quantidade de barras e estados compatíveis com o template encontrado.

Não adicionar controles falsos sobre a HUD para esconder um problema de resolução.

Manter cenários derivados de coleções, bindings e estruturas reais, não somente de nomes de arquivos.

## 7. CHAT, SERVER FORMS E SCREEN CONTENTS

Revisar profundamente a edição de:

- `chat_screen`.
- `server_form`.
- Action Forms.
- Modal Forms.
- Conteúdos de Crafting Table.
- Instâncias de factory.
- Coleções dinâmicas.
- Templates compartilhados.

Quero selecionar visualmente os controles internos, navegar até sua origem e editar propriedades compatíveis.

Manter:

- Editar definição compartilhada.
- Editar somente contexto/instância, quando representável.
- Editar dados de cenário.

O aviso sobre instância gerada por factory **não deve impedir a navegação e a edição do template responsável**.

### Chat

Testar:

- Campo de entrada.
- Histórico de mensagens.
- Scroll.
- Painéis de conteúdo.
- Botões.
- Autocomplete.
- Bindings e visibilidade.
- Clipping.
- Layout por diferentes resoluções.

Preservar interações dependentes do Minecraft e identificar as que só podem ser simuladas.

## 8. LABELS, ALINHAMENTO DE TEXTO E ÁREAS COM SCROLL

Quero conseguir colocar facilmente o texto de um label no canto superior esquerdo, superior direito, centro e outras posições.

No Inspector, oferecer:

**Texto → Alinhamento**

Com um seletor visual de nove posições quando adequado.

Distinguir:

- Anchor do controle.
- Alinhamento interno do texto.
- Tamanho do controle.
- Quebra de linha.
- Clipping.
- Padding.
- Localização `.lang`.

Não aplicar propriedades legadas como se funcionassem nas versões atuais.

### Scroll restrito a uma área

Adicionar um assistente:

**Criar área rolável**

Permitir escolher:

- Viewport da rolagem.
- Contêiner do conteúdo.
- Direção.
- Tamanho.
- Clipping.
- Barra de rolagem.
- Velocidade.
- Controles internos.

Gerar a estrutura válida de `scroll_view` e dependências correspondentes.

Quero que apenas o conteúdo interno role, sem mover toda a Screen.

## 9. TEXTURAS, IMPORTAÇÃO DE PASTAS E 9-SLICE

No Gerenciador de Recursos:

**Importar pasta de texturas**

Permitir selecionar uma pasta local e importar sua estrutura recursivamente, preservando caminhos e subpastas relevantes.

Reconhecer:

- PNGs.
- Spritesheets.
- Atlas e metadados.
- Definições de 9-slice em controles ou arquivos associados.
- Recursos auxiliares reconhecíveis.

Não inventar metadados de 9-slice apenas porque o arquivo possui determinado nome.

Se a definição de 9-slice depender de uma propriedade JSON, preservar e associar essa configuração.

Mostrar a textura no seletor visual com miniaturas.

### Proporção correta

Se uma textura quadrada estiver em um controle horizontal e o modo de imagem for proporcional, mantê-la quadrada e centralizada.

Não distorcer a textura.

O editor deve preservar a proporção por padrão durante redimensionamento manual de imagens sem 9-slice, respeitando os modos nativos realmente definidos por `keep_ratio`, `fill`, `tiled` e outros.

Uma imagem com 9-slice válido deve renderizar os nove segmentos corretamente.

Não confundir tamanho do controle com tamanho desenhado da textura.

### Pixel art nítida

Respeitar amostragem adequada, incluindo o comportamento de `bilinear` quando aplicável.

Evitar borrões em texturas e fontes pixeladas.

## 10. ELIMINAR FLICKER, TREMOR E DESLOCAMENTO

O preview e o In Game apresentam ocasionalmente:

- Imagens piscando.
- Textos tremendo.
- Posições mudando entre frames.
- Texturas borradas.
- Layout recalculado sem mudança de dados.

Investigar:

- Oscilação de resolução.
- Arredondamento inconsistente.
- Pixel snapping.
- Conversão de DPI.
- Recriação de elementos.
- Invalidação excessiva de layout.
- Race conditions de carregamento.
- Fontes carregadas tardiamente.
- Bindings reavaliados continuamente.
- Animações concorrentes.
- Transformações acumuladas incorretamente.

Corrigir a causa raiz e medir FPS, tempos de frame e estabilidade geométrica.

Não esconder o problema desativando arbitrariamente controles ou animações.

## 11. VARIANTES DESKTOP E POCKET

Quero que o seletor **Desktop / Pocket** escolha a composição real utilizada no contexto correspondente.

Se existir uma definição alternativa como `anvil_screen_pocket.json`, investigue como a versão instalada a seleciona.

O Studio deve resolver:

- `ui_defs`.
- Referências de instância.
- Variáveis como `$pocket_screen` e `$desktop_screen`.
- Templates.
- Estados de plataforma.
- Safe areas.
- Escala de UI.
- Diferenças reais entre as variantes.

Não faça apenas:

**Modo Pocket = diminuir largura da viewport.**

Também não substitua arquivos por semelhança de nome sem verificar a seleção real.

Quando a variante Pocket for identificada, permita editá-la separadamente, preservando a versão Desktop.

Quando não existir variante específica, mostrar a mesma UI sob o contexto Pocket e indicar isso corretamente.

Testar um conjunto variado de telas vanilla para descobrir o padrão de resolução e seleção das variantes.

## 12. SLOTS, ÍNDICES E COLEÇÕES DINÂMICAS

Quero personalizar slots individuais de inventários, Grids e Action Forms quando isso for compatível.

Oferecer:

**Editar elemento da coleção**

Com:

- Coleção.
- Template de origem.
- Índice.
- Posição no Grid.
- Dados associados.
- Estados de seleção/hover.
- Texturas disponíveis.
- Definições de origem.
- Bindings.
- Escopo da alteração.

### Dois modos

**A — Editar dentro do Grid**

Alterar aparência, estados e propriedades compatíveis mantendo o item no layout.

**B — Separar do Grid**

Executar reparenting válido, recalcular posição e preservar a estrutura restante.

### Índice específico

Investigue mecanismos documentados de índice, Grid e coleção para alcançar determinado item.

Quando o runtime utilizar template compartilhado para todas as instâncias, não prometa um override exclusivo por índice sem uma forma válida de representar essa diferença.

Se a personalização exigir seleção condicional de dados, templates alternativos ou transformação da coleção, permita o procedimento compatível e documente as dependências.

### Action Forms

Testar botões gerados dinamicamente por Server Forms.

Preservar seus índices, respostas e bindings.

A edição visual não pode alterar involuntariamente qual opção será retornada ao jogo.

### Reorganização

Manter:

- Clique simples: seleciona contêiner gerenciador.
- Duplo clique: entra na edição dos filhos.
- Arraste: reorganiza Grid ou Stack Panel sem desagrupar.
- Desagrupar: ação explícita separada.

## 13. UI DE VARIÁVEIS GLOBAIS E UI DEFS

`_global_variables.json` e `_ui_defs.json` não são telas comuns.

**Não abrir um preview Minecraft vazio para esses documentos.**

Abrir diretamente visualizadores apropriados:

### Global Variables

Tabela com variáveis, valores, tipos inferidos, origem, referências e usos.

Permitir adicionar, editar, remover, renomear com segurança e navegar.

### UI Defs

Lista dos arquivos UI registrados, seus caminhos, namespaces, existência e dependências.

Permitir adicionar, remover e localizar registros.

### Ciclo de vida

Corrigir os bugs em que esses visualizadores:

- Permanecem visíveis após abrir outra UI.
- Não desaparecem ao fechar o arquivo.
- Sobrepõem o preview.
- Permanecem abertos ao entrar em Animações.

O workspace ativo deve ser identificado pelo tipo de documento.

**Não mostrar Editor de Animações para `_ui_defs.json` ou `_global_variables.json`.**

Fechar ou trocar de documento deve desmontar/ocultar apenas as ferramentas que não pertencem ao novo contexto, sem destruir dados de edição válidos.

## 14. MELHORAR A ORGANIZAÇÃO E LEGIBILIDADE DO APP

Revisar:

- Barra superior.
- Explorer.
- Hierarquia.
- Inspector.
- Console.
- Painéis flutuantes.
- Configurações.
- Cenários.
- Recursos.
- Variáveis.
- Animações.

### Contraste

Corrigir textos quase invisíveis em botões e menus.

Testar estados:

- Normal.
- Hover.
- Pressed.
- Disabled.
- Selected.

Utilizar contraste suficiente em temas claro e escuro.

Não depender somente de cor para indicar seleção.

### Janelas móveis

Tornar Configurações e outras janelas apropriadas arrastáveis pela barra de título.

Permitir redimensionamento quando necessário.

Preservar foco, scroll e estado interno.

Impedir que a janela seja arrastada completamente para fora da área acessível.

Manter painéis encaixados quando forem mais adequados à função.

Preservar layout recolhível, redimensionável e persistente.

## 15. EDITOR DE ANIMAÇÕES — RECONSTRUÇÃO FUNCIONAL

O editor atual ainda não possui a interação visual desejada.

Use a experiência do Blockbench como referência de usabilidade, sem copiar seu formato de animação.

### Navegação principal

Adicionar **Animações** como aba principal, ao lado de:

**Visual | Dividido | JSON | Animações**

Não depender de um modal gigante.

O workspace de Animações deve preservar o mesmo sistema de painéis, preview, seleção e Inspector do editor normal.

### Modos de visualização dentro de Animações

Na região superior esquerda desse workspace, oferecer:

**Preview | Dividido | JSON | Keyframes**

Esses modos controlam como editar/visualizar a animação dentro do workspace, sem confundir com as abas principais.

### Timeline

- Régua de segundos.
- Playhead.
- Faixas por propriedade.
- Keyframes arrastáveis.
- Multi-seleção.
- Copiar/colar.
- Snap temporal.
- Easing.
- Loop.
- Zoom.
- Undo/Redo.
- Menus de botão direito.

### Criação

No painel de animações à esquerda, clicar em:

**+ Nova animação**

Abrir um formulário compacto com:

- Nome.
- Tipo.
- Duração.
- Evento de início.
- Evento final.
- Evento de reset.
- Easing.
- Loop.
- Modo de reprodução.
- Controle de destino.

Mostrar somente propriedades compatíveis com o tipo selecionado.

Não obrigar o usuário a criar a animação primeiro e depois procurar cada campo em lugares diferentes.

## 16. EDITAR KEYFRAMES DIRETAMENTE PELO PREVIEW

Este comportamento é obrigatório.

Quando o usuário entrar no modo **Editar animação**:

1. Seleciona o controle.
2. Seleciona a propriedade animável.
3. Move o playhead.
4. Altera o controle no preview.
5. O Studio cria ou atualiza o keyframe naquele tempo.

### Exemplo

No tempo `0,00 s`:

Offset X = 0, Y = 0.

Mover o playhead para `0,05 s`.

Arrastar o controle no preview.

O Studio cria ou modifica um keyframe em `0,05 s`, com os novos valores.

Não modificar acidentalmente o offset base da definição.

Mostrar claramente:

**Editando layout** ou **Editando keyframe**.

### Auto-key

Oferecer opção:

**Criar keyframes automaticamente ao editar no preview**

Quando ligada, editar uma propriedade animável no instante atual cria o keyframe.

Quando desligada, permitir editar somente o keyframe existente ou solicitar confirmação para criar um.

### Loop contínuo

Opção:

**Loop com continuidade**

Ao habilitar, oferecer sincronizar o estado final com o inicial para os canais apropriados.

Se houver keyframes finais divergentes:

- Mostrar a diferença.
- Oferecer copiar valores iniciais para o final.
- Preservar os demais keyframes.
- Permitir cancelar.

Não alterar silenciosamente a animação original.

O loop exportado deve utilizar encadeamentos ou mecanismos válidos. Não gerar ciclos que travem o Minecraft.

### Modos de reprodução

Oferecer:

- Executar uma vez e parar no último frame.
- Executar uma vez e restaurar estado inicial, quando compatível.
- Loop.
- Reiniciar ao abrir o contexto, se houver gatilho comprovado.
- Reprodução manual.
- Reprodução por evento de botão compatível.

Separar o comportamento do player do Studio daquilo que é exportável para Minecraft.

### Controles

Usar um único botão alternável:

**<escape>▶</escape> Reproduzir / <escape>⏸</escape> Pausar**

Não manter dois botões separados e redundantes.

**Espaço** alterna reprodução e pausa quando o foco não estiver em um campo de texto.

Preservar Stop/Reiniciar quando necessários e manter a barra temporal do preview normal.

### Eventos

O usuário observou que retirar:

```json
"play_event": "screen.enter"
```

permitiu que certas animações funcionassem.

Investigue esse caso concreto.

Não atribua `screen.enter` automaticamente a toda animação.

Valide se o evento realmente é produzido pelo contexto e se o tipo de animação o suporta.

Para animações sem gatilho explícito, preserve o comportamento nativo de inicialização compatível em vez de adicionar um evento arbitrário.

### Serialização

Converter keyframes visuais em segmentos e referências de animação válidos.

Não exportar uma propriedade arbitrária `keyframes` se a versão-alvo não a suportar.

Preservar expressões, bindings e definições avançadas que o editor visual não saiba representar completamente.

## 17. GESTOS RÁPIDOS DE EDIÇÃO

### Alterar alpha com o mouse

Nos modos de edição Visual e Animações:

**Ctrl + Shift + clicar e arrastar horizontalmente**

- Arrastar para a direita: aumentar alpha.
- Arrastar para a esquerda: diminuir alpha.
- Mostrar valor atual.
- Atualizar o preview imediatamente.
- Respeitar os limites válidos.
- Registrar uma operação Undo/Redo por gesto.

No modo Animações, se o auto-key estiver ativo, alterar o keyframe de alpha no tempo atual.

No modo normal, editar o alpha base ou override local correto.

Definir prioridade desse gesto para que ele não conflite com seleção por área ou outros atalhos.

### Scrubbing numérico

Nos campos numéricos do Inspector:

**Clicar e arrastar horizontalmente ou verticalmente** para aumentar/reduzir o valor.

- Incremento padrão: 1 para inteiros.
- Decimais: incremento compatível.
- Mostrar valor durante o gesto.
- Permitir digitação manual.
- Permitir Esc para cancelar.
- Preservar foco e seleção.
- Não editar acidentalmente ao tentar selecionar texto.

Oferecer também scroll numérico com foco, sem roubar o scroll normal do Inspector.

## 18. PRESETS COMPLETOS E VALIDÁVEIS

Adicionar ou corrigir presets para:

- Close button.
- Button.
- Toggle.
- Checkbox.
- Radio.
- Input/Edit box.
- Scroll View.
- Tooltip.
- Image.
- Label.
- Grid.
- Stack Panel.
- Elementos animados.
- Controles compostos.

### Close button

Quero um preset real para botão de fechar, com aparência e ação válidas para o contexto suportado.

Não adicionar um botão decorativo que não fecha nada e chamá-lo de funcional.

O usuário deve saber qual comportamento será executado.

### Dependências

Cada preset deve:

1. Declarar suas dependências.
2. Verificar quais existem.
3. Resolver templates e variáveis válidos.
4. Inserir definições necessárias.
5. Validar bindings.
6. Evitar propriedades inválidas.
7. Exportar corretamente.

Testar os presets em UI normal, Pocket e pack desconhecido quando aplicável.

## 19. DIAGNÓSTICOS SEM ALERTAS AMARELOS DESNECESSÁRIOS

Atualmente aparecem muitos avisos que não indicam problemas reais.

Revisar o classificador de diagnósticos.

Separar:

**Erro real:** sintaxe inválida, estrutura incompatível comprovada, recurso obrigatório realmente ausente.

**Aviso:** dependência incerta, possível incompatibilidade, informação que precisa de configuração.

**Informação:** comportamento dependente do runtime, aproximação do preview ou recurso não simulado.

Não repetir milhares de vezes o mesmo diagnóstico.

Agrupar por causa raiz.

Não marcar um binding legítimo do jogo como erro só porque os dados não estão disponíveis no preview.

Mas não ocultar problemas reais apenas para limpar o console.

Oferecer:

- Ir para o problema.
- Ver origem.
- Entender causa.
- Abrir documentação.
- Corrigir quando seguro.
- Silenciar categorias informativas configuráveis.

## 20. TUTORIAL E AJUDA CONTEXTUAL

Atualizar o tutorial para explicar:

- Tooltips.
- Botões e ações.
- Editor de conexões.
- Bossbars e cenários.
- Chat e Server Forms.
- Labels e alinhamento.
- Scroll View.
- Texturas e 9-slice.
- Desktop/Pocket.
- Slots dinâmicos.
- Factories e índices.
- Variáveis globais.
- UI Defs.
- Editor de animações.
- Keyframes automáticos.
- Eventos válidos.
- Loops.
- Gestos de alpha.
- Scrubbing numérico.
- Diagnósticos.
- Exportação.

Cada módulo deve conter explicação, demonstração real e exercício opcional.

Atualizar os textos em português e inglês.

Ao finalizar, ensinar como acessar cada ferramenta no aplicativo realmente implementado.

## 21. PERFORMANCE E TESTES DE REGRESSÃO

Antes de liberar a beta, executar profiling real.

Corrigir:

- Congelamentos.
- Crashes.
- Vazamentos de memória.
- Listeners duplicados.
- Reavaliações infinitas.
- Cache obsoleto.
- Flicker.
- Recarregamentos desnecessários.
- Layout thrashing.
- Parsing durante arraste ou reprodução.

Reutilizar uma única geometria efetiva para preview, seleção, handles e alinhamento.

Usar índices incrementais para definições, referências, texturas e bindings.

### Matriz mínima de testes

**Anvil:** close button, slots, Grid, exportação sem alterações.

**Anvil Pocket:** variante correta, seleção por área, reorganização.

**Inventory:** slots, crafting, estados, sidebar e viewport responsiva.

**HUD:** XP, bossbar, raid, hotbar e bindings dinâmicos.

**Start Screen:** logo proporcional, botões compostos e elementos decorativos.

**Chat:** input, scroll, layouts e bindings.

**Server Forms/Pokédex:** buttons, templates, factories e edição de contexto.

**Editor:** tooltips, autocomplete, LANG, variáveis, UI Defs, Inspector e painéis.

**Animações:** criação, edição no preview, loop, eventos, keyframes e sincronização JSON.

**Texturas:** quadrada em área retangular, 9-slice, atlas, flipbook e pixel art.

**Plataformas:** Desktop/Pocket, resoluções e escalas diferentes.

### Validação

Para cada caso:

- Abrir.
- Editar.
- Salvar.
- Exportar.
- Reabrir do disco.
- Verificar referências.
- Executar testes automatizados.
- Comparar com o Minecraft quando acessível.

Não declarar compatibilidade com o jogo apenas por validação sintática.

## 22. GERAR A ÚLTIMA BETA WINDOWS

Após os testes e correções:

- Incrementar a versão beta de acordo com o histórico real.
- Gerar `.exe` Windows x64.
- Testar inicialização sem servidor de desenvolvimento.
- Testar abertura, edição, simulação, salvamento e exportação.
- Incluir traduções, tutorial e recursos próprios.
- Produzir SHA-256.
- Gerar notas de versão.
- Registrar bugs conhecidos.

**Não publicar código-fonte.**

Usar repositório privado de desenvolvimento e, caso autorizado, repositório separado de distribuição que contenha somente documentação e binários compilados.

Não tornar repositórios públicos nem publicar releases sem autorização.

Se alguma função ainda não estiver comprovadamente compatível com o Minecraft, classificá-la como experimental ou limitada.

Não declarar que a beta está 100% validada sem os testes correspondentes.

## ENTREGA FINAL

Informe objetivamente:

1. Causas dos principais bugs corrigidos.
2. Funcionalidades implementadas.
3. O que é nativo de JSON UI e o que é somente simulação.
4. Como foram usadas as referências da Bedrock Wiki.
5. Testes executados e resultados.
6. Screenshots reais, quando disponíveis.
7. Métricas de desempenho.
8. Problemas restantes.
9. Versão e caminho do `.exe`.
10. SHA-256.
11. Passo a passo em português para usar as novas ferramentas.

## REGRA ABSOLUTA

**Não quero uma beta com mais funcionalidades superficiais e novos bugs. Quero uma versão com ferramentas completas, intuitivas e testadas.**

A edição visual deve produzir alterações reais nos arquivos corretos.

A prévia deve corresponder à geometria e ao comportamento que o Minecraft interpreta, dentro dos limites comprovados.

A navegação deve ser rápida.

Os controles dinâmicos devem continuar dinâmicos.

Os presets precisam ter dependências válidas.

As animações precisam funcionar tanto visualmente quanto no JSON exportado.

E nenhuma correção deve quebrar outras interfaces.

**Continue do estado atual, corrija as causas raiz, finalize as ferramentas e só então prepare o executável da beta.**