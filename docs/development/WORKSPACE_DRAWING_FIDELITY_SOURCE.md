Pelas capturas, há três problemas que precisam ser resolvidos juntos, e não com ajustes isolados:

1. Os botões são difíceis de configurar. O texto não se adapta bem ao tamanho do botão, e o Inspector mostra variáveis herdadas como `$button_text_size` sem oferecer uma edição visual suficientemente simples da fonte, escala e alinhamento.
2. O modo de desenho interfere na seleção. Ao tentar criar um controle, o editor pode selecionar outro elemento que está por baixo. Isso indica um conflito no gerenciamento dos eventos do mouse.
3. A fidelidade entre Studio e Minecraft continua incorreta. No exemplo do Beacon, a imagem aparece esticada no editor, mas proporcional e centralizada no jogo. O botão de fechar também muda de posição.

Verifiquei que a documentação JSON UI distingue `keep_ratio`, `fill`, `nineslice_size` e `bilinear`, além de propriedades de texto como `font_type`, `font_size` e `font_scale_factor`. Esses comportamentos precisam ser resolvidos conjuntamente com herança, variáveis e geometria.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://wiki.bedrock.dev\&sz=32)

Bedrock Wiki



Há ainda um cuidado importante com a exportação: arquivos JSON UI, `_ui_defs.json` e texturas pertencem à estrutura do Resource Pack. Se você selecionar uma pasta de Behavior Pack, o Studio precisa identificar isso e localizar ou criar um Resource Pack adequado, em vez de colocar os arquivos no tipo errado de pacote.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://wiki.bedrock.dev\&sz=32)

Bedrock Wiki



# CODEX — BEDROCK UI STUDIO 0.8 BETA: CORREÇÃO DEFINITIVA DO DESENHO VISUAL, BOTÕES, TEXTURAS, INSPECTOR, EXPORTAÇÃO DE ADD-ONS E REFORMULAÇÃO DO LAYOUT

## MISSÃO PRINCIPAL

Continue exatamente de onde parou no projeto Bedrock UI Studio.

**Esta é uma correção prioritária da versão 0.8 Beta. Não reinicie o projeto, não descarte implementações e não abandone a reformulação do workspace já iniciada.**

As capturas fornecidas mostram problemas reais que precisam ser corrigidos na arquitetura, e não apenas escondidos visualmente.

Prioridades desta etapa:

1. Corrigir definitivamente a fidelidade entre preview e Minecraft.
2. Tornar a criação de botões e a edição de texto intuitivas.
3. Corrigir a ferramenta de desenho e a seleção involuntária de controles.
4. Implementar redimensionamento simétrico com Alt.
5. Implementar scrubbing numérico consistente em todo o Inspector.
6. Corrigir a renderização proporcional das imagens e o 9-slice.
7. Corrigir o posicionamento dos close buttons.
8. Implementar exportação inteligente para Resource Packs existentes.
9. Gerenciar automaticamente `_ui_defs.json` e dependências de texturas.
10. Completar a reorganização minimalista dos painéis.
11. Executar testes reais de exportação.
12. Continuar os requisitos restantes da 0.8 Beta.

**Não gere a release 0.8 Beta antes da conclusão e validação do escopo previsto na matriz.**

---

## 1. CORRIGIR A EDIÇÃO DE TEXTOS DENTRO DOS BOTÕES

Atualmente estou tendo muita dificuldade para fazer um texto caber corretamente dentro de um botão.

Muitos botões utilizam templates complexos, como:

`elemento@common_buttons.light_text_button`

Esses templates podem possuir:

- `button_content`.
- `button_text`.
- `font_type`.
- `font_size`.
- `font_scale_factor`.
- `text_alignment`.
- `size`.
- `offset`.
- Padding estrutural.
- Variáveis herdadas.
- Estados normal, hover e pressed.
- Elementos internos.

Quero que o Studio identifique automaticamente o label responsável pelo texto e ofereça um editor visual direto.

### Inspector — Texto do botão

Quando selecionar um botão, apresentar uma seção:

**Texto e tipografia**

Com:

- Texto exibido.
- Chave LANG, quando utilizada.
- Tipo de fonte.
- Tamanho da fonte.
- Fator de escala.
- Alinhamento horizontal.
- Alinhamento vertical.
- Cor.
- Shadow.
- Quebra de linha.
- Área disponível para texto.
- Padding, se implementado pela composição.
- Origem de cada propriedade.

Não me obrigue a abrir manualmente cinco níveis de `controls` apenas para alterar o tamanho da letra.

### Botões herdados

Se a tipografia estiver definida dentro de um template compartilhado:

- Encontrar o label efetivo.
- Identificar as variáveis responsáveis.
- Mostrar os valores resolvidos.
- Permitir editar a definição de origem.
- Permitir criar override local válido quando possível.

Se `$button_text_size` estiver associado a um valor herdado, permitir modificar esse parâmetro sem substituir incorretamente toda a estrutura original.

### Ferramenta de ajustar texto

Adicionar:

**Ajustar texto ao botão**

Com modos:

- Manter tamanho original.
- Ajustar fonte para caber.
- Ajustar tamanho do botão ao texto.
- Permitir quebra de linha.
- Manter uma linha e indicar overflow.

O ajuste automático deve calcular o espaço realmente disponível e utilizar propriedades exportáveis compatíveis.

Se o ajuste depender de uma configuração exclusiva do Studio, não exportar uma propriedade fictícia.

### Preview

Ao alterar fonte, escala ou texto, atualizar imediatamente o preview sem reconstruir toda a Screen.

Testar caracteres acentuados, textos longos, inglês, português e fontes Minecraft.

---

## 2. REDIMENSIONAR SIMETRICAMENTE COM ALT

Quero que a ferramenta de redimensionar funcione como um editor gráfico profissional.

### Comportamento normal

Ao arrastar o handle direito, altera-se a borda direita.

Ao arrastar o handle superior, altera-se a borda superior.

### Segurando Alt

**Alt + arrastar qualquer handle deve redimensionar simetricamente em relação ao centro do elemento.**

Exemplos:

- Arrasto a borda direita em 10 unidades → a esquerda também se expande em 10 unidades.
- Arrasto um canto → os lados opostos acompanham proporcionalmente ao movimento.
- O centro geométrico do elemento permanece estável.

### Shift

Shift deve preservar a proporção quando a ferramenta permitir.

### Alt + Shift

Redimensionamento simétrico mantendo proporção.

### Implementação

O cálculo precisa considerar:

- Geometria do pai.
- Anchors.
- Offset.
- Size.
- Zoom.
- Coordenadas locais.
- Limites.
- Layouts automáticos.
- Elementos com dimensão dinâmica.

Não basta alterar a caixa visual do editor.

A operação precisa modificar o JSON de maneira compatível.

Para tamanhos definidos por variáveis ou expressões, oferecer edição do parâmetro, override válido ou explicação da restrição.

---

## 3. SCRUBBING NUMÉRICO UNIVERSAL NO INSPECTOR

Quero que qualquer campo numérico compatível tenha edição por arraste do mouse.

Exemplos:

- Size.
- Offset.
- Alpha.
- Layer.
- Escala.
- Valores de cor.
- UV.
- FPS.
- Duração.
- Valores de animação.
- Índices.
- Propriedades numéricas de presets.

### Comportamento obrigatório

Ao clicar e arrastar na região apropriada do campo:

- Direita ou cima: aumentar.
- Esquerda ou baixo: diminuir.
- Movimento lento: alteração lenta.
- Movimento rápido: alteração correspondente à distância percorrida.
- Mouse parado: valor completamente parado.

**Não implementar alteração contínua por tempo enquanto o botão estiver pressionado.**

O valor deve depender do deslocamento do mouse, não de um timer que continua incrementando sozinho.

### Precisão

- Inteiros utilizam passos inteiros por padrão.
- Decimais usam passos adequados.
- Shift permite ajuste fino.
- Outro modificador configurável pode acelerar.
- Respeitar limites válidos.
- Exibir o valor enquanto arrasta.
- Permitir digitação normal.
- Esc cancela o gesto.
- Undo desfaz o gesto inteiro.

### Usabilidade

Oferecer scrubbing preferencialmente pelo label, área de arraste ou affordance do campo.

Não impedir o usuário de selecionar texto e editar valores manualmente.

Não alterar valores ao rolar o Inspector sem foco explícito.

---

## 4. CORRIGIR A FERRAMENTA DE DESENHO

Atualmente, ao escolher desenhar um botão, imagem ou painel, às vezes o Studio seleciona um controle localizado por baixo do cursor.

Isso atrapalha muito a criação visual.

### Comportamento correto

Quando uma ferramenta de criação estiver ativa:

1. O clique inicia uma operação de desenho.
2. O elemento abaixo do cursor não é selecionado automaticamente.
3. O movimento do mouse define o retângulo.
4. O preview mostra a geometria temporária.
5. Soltar o mouse confirma a criação.
6. O novo controle é selecionado.
7. O Inspector abre suas propriedades.

### Arquitetura

Separar os modos:

- Seleção.
- Movimento.
- Redimensionamento.
- Desenho.
- Edição interna de Grid/Stack.
- Edição de animação.
- Simulação.

Use um controlador explícito de ferramentas e estados de ponteiro.

Durante o desenho:

- Capturar o ponteiro.
- Suspender hit-testing de seleção comum.
- Não propagar o evento inicial para controles abaixo.
- Não alterar o elemento pai durante o gesto.
- Não disparar botões simulados.
- Não iniciar simultaneamente movimento de outro elemento.

Ao soltar ou cancelar, restaurar o estado correto.

### Esc

Esc cancela o desenho em andamento.

### Parenting

Se um pai estiver selecionado antes da escolha da ferramenta, criar o novo elemento como filho dele quando permitido.

A ferramenta não pode trocar silenciosamente o pai porque o usuário clicou sobre uma imagem filha durante o desenho.

### Coordenadas

Gravar o Size e Offset corretos no sistema local do pai.

Testar com:

- Zoom elevado.
- Zoom reduzido.
- Viewport redimensionada.
- Painéis aninhados.
- Grid.
- Stack Panel.
- Scroll View.
- Desktop.
- Pocket.

---

## 5. CORRIGIR DEFINITIVAMENTE IMAGENS SEM 9-SLICE

Esse problema já foi relatado várias vezes.

No exemplo do Beacon, o Studio estica a imagem horizontalmente, mas o Minecraft apresenta a imagem proporcional e centralizada.

**O preview precisa reproduzir a geometria real da imagem desenhada, não simplesmente preencher o retângulo do controle.**

### Regra para imagem proporcional

Quando o modo efetivo da imagem for preservar proporção, com ausência de fill/stretch incompatível:

- Preservar a proporção original da textura.
- Não cortar o conteúdo.
- Não distorcer horizontalmente.
- Não distorcer verticalmente.
- Centralizar dentro da caixa de desenho conforme o comportamento nativo.
- Usar o limite de largura ou altura que primeiro restringir a imagem.

Exemplo:

Imagem original quadrada.

Controle com Size:

`[160, 40]`

Se o comportamento efetivo for de ajuste proporcional dentro da caixa, a imagem desenhada deve continuar quadrada, com dimensões proporcionais, e ficar centralizada.

Não pode virar uma imagem de 160×40 simplesmente porque esse é o tamanho do controle.

### Atenção às propriedades nativas

Analise corretamente:

- `keep_ratio`.
- `fill`.
- `nineslice_size`.
- `tiled`.
- `uv`.
- `uv_size`.
- `base_size`.
- `bilinear`.
- Herança.
- Variáveis.
- Templates.

Não imponha a regra de ajuste proporcional a imagens cujo JSON define explicitamente outro comportamento nativo.

A meta é reproduzir o Minecraft, não inventar uma regra global diferente.

### 9-slice

Quando existir 9-slice válido, aplicar a divisão correta em nove regiões.

Preservar bordas e cantos.

Quando não existir, não esticar artificialmente a textura na prévia se o jogo preserva sua proporção.

### Pixel art

Evitar borrões e interpolação inadequada.

Respeitar configurações efetivas de filtragem.

### Teste principal

Comparar o exemplo do Beacon:

1. Minecraft real.
2. Preview Visual.
3. Preview In Game.
4. Arquivo exportado.

A forma e o posicionamento da imagem precisam concordar nos cenários equivalentes.

---

## 6. CORRIGIR NOVAMENTE O CLOSE BUTTON

O botão de fechar continua mudando de posição após exportar certas interfaces.

Esse é um bug de fidelidade bloqueante.

### Investigar

- Pai original.
- Anchor From.
- Anchor To.
- Offset.
- Size.
- Escala.
- Tela ativa.
- Desktop/Pocket.
- Referências herdadas.
- Variáveis de template.
- Contêiner de conteúdo.
- Coordenadas de Screen.
- Transformações do preview.
- Ordem e geometria dos pais.

Não usar offsets especiais para cada arquivo.

Corrigir a interpretação universal de coordenadas.

### Preset obrigatório

Adicionar finalmente:

**Close Button**

Na barra de ferramentas e biblioteca de presets.

O preset deve:

- Ter imagem válida.
- Ter estados quando disponíveis.
- Resolver dependências.
- Utilizar um mecanismo de fechamento compatível.
- Respeitar o pai e os anchors.
- Funcionar após exportação no contexto suportado.

Não criar apenas um botão com um X desenhado que não realiza nenhuma ação.

### Testes

- Anvil.
- Inventory, quando apropriado.
- Beacon ou outra tela customizada compatível.
- UI criada do zero.
- Desktop.
- Pocket.

---

## 7. EXPORTAÇÃO INTELIGENTE PARA RESOURCE PACK EXISTENTE

Quero conseguir exportar uma UI diretamente para a pasta de um add-on existente.

Ao escolher o destino, o Studio deve analisar a estrutura do pacote.

### Destino com Resource Pack existente

Exemplo:

`C:\...\MeuAddon_RP`

Ao exportar:

1. Identificar a raiz do Resource Pack.
2. Verificar `manifest.json`, quando presente.
3. Criar `ui/` se necessário.
4. Criar ou atualizar `_ui_defs.json` quando necessário.
5. Adicionar o caminho correto da nova definição UI.
6. Evitar registros duplicados.
7. Preservar os registros existentes.
8. Copiar arquivos JSON UI dependentes.
9. Copiar texturas externas utilizadas.
10. Preservar caminhos relativos corretos.
11. Validar tudo depois da gravação.

### Caminhos

Se o usuário exportar:

`minha_tela.json`

O Studio deve determinar o registro adequado, por exemplo:

`ui/minha_tela.json`

Usar a estrutura exigida pela versão e pelo pack real.

Não escrever caminho absoluto do Windows dentro de `texture` ou `_ui_defs.json`.

### Se não existir `ui/`

Criar a pasta.

### Se não existir `_ui_defs.json`

Criar a estrutura válida necessária.

### Se `_ui_defs.json` já existir

Atualizar preservando o conteúdo anterior.

### Se o destino for um Behavior Pack

Detectar que não se trata de um Resource Pack.

Oferecer selecionar o Resource Pack correspondente ou criar um Resource Pack compatível, com confirmação.

Não colocar arquivos de UI arbitrariamente na estrutura errada.

### Pack novo

Quando criar um novo Resource Pack completo, gerar os metadados necessários utilizando o formato correto, incluindo manifest, sem inventar dependências de BP não solicitadas.

---

## 8. COPIAR AUTOMATICAMENTE TEXTURAS IMPORTADAS

Se eu importar uma pasta de texturas, escolher uma imagem e utilizá-la em um controle, quero que essa textura seja incluída no add-on ao salvar/exportar o pack.

### Fluxo

1. Importar pasta de texturas.
2. Selecionar uma imagem.
3. Aplicar ao controle.
4. Salvar/exportar para Resource Pack.
5. O Studio identifica a origem externa.
6. Copia a textura para o caminho correto dentro do pack.
7. Atualiza a referência no JSON quando necessário.
8. Confirma que o caminho exportado resolve corretamente.

### Dependências

Também identificar:

- Spritesheets.
- Imagens de animações.
- Recursos referenciados.
- Atlas ou metadados associados.
- Texturas com 9-slice configurado.

Não copiar a biblioteca vanilla inteira por causa de uma única textura.

Copiar somente dependências necessárias e licenciadas para inclusão.

### Conflitos

Se já existir uma textura com o mesmo caminho:

- Comparar os arquivos.
- Reutilizar quando forem equivalentes.
- Oferecer resolução de conflito quando diferirem.
- Evitar sobrescrita silenciosa.

### Salvamento versus exportação

Diferenciar:

**Salvar documento:** salvar alterações no arquivo de trabalho.

**Exportar para pack:** preparar a estrutura necessária e copiar as dependências para o destino.

Se o usuário estiver editando diretamente um Resource Pack e a operação de salvar precisar incorporar novos recursos, informar claramente os arquivos adicionais que serão gravados.

Não modificar pacotes externos silenciosamente.

---

## 9. VALIDAÇÃO ANTES DE EXPORTAR

Adicionar uma etapa de validação do pack:

**Verificar compatibilidade e dependências**

Verificar:

- Sintaxe JSON.
- Definições referenciadas.
- Namespaces.
- Variáveis.
- Bindings.
- Texturas.
- Animações.
- Presets.
- UI Defs.
- Arquivos ausentes.
- Duplicações.
- Referências locais inválidas.
- Conflitos de nome.
- Paths.
- Preservação de templates.
- Compatibilidade com versão-alvo.

### Relatório

Mostrar:

- Arquivos que serão criados.
- Arquivos que serão atualizados.
- Recursos que serão copiados.
- Referências que serão corrigidas.
- Avisos.
- Erros bloqueantes.

Não classificar como erro propriedades legítimas cujo valor depende do runtime.

### Operação segura

Preparar alterações em uma área temporária quando possível.

Validar antes de substituir arquivos.

Se falhar, preservar a versão anterior do pack.

Criar backup apropriado de arquivos sobrescritos.

Não deixar `_ui_defs.json` atualizado apontando para um arquivo que falhou ao ser exportado.

---

## 10. REFORMULAÇÃO MINIMALISTA DE TODAS AS ÁREAS RESTANTES

Os screenshots mostram áreas que ainda não receberam a reorganização prometida.

Especialmente:

- Inspector.
- Biblioteca de itens.
- Simulação de inventário.
- Controles de animação.
- Resolução e zoom.
- Painéis auxiliares.
- Configurações.
- Barra de propriedades.
- Diagnósticos.
- Menus e janelas modais.

### Objetivo

Quero a experiência de um editor profissional com inspiração no Blockbench e no Ore UI.

Mais espaço para conteúdo.

Menos botões com textos extensos.

Ícones consistentes.

Menus agrupados.

Painéis recolhíveis.

Informações organizadas por categoria.

Boa responsividade.

### Simulador de itens

A área mostrada nas capturas está visualmente desorganizada.

Existem campos muito grandes, textos pouco legíveis e ferramentas sem agrupamento claro.

Reorganize em:

**Biblioteca**

- Busca.
- Categorias.
- Itens com ícone e nome.

**Item selecionado**

- Ícone.
- Nome.
- Identificador.
- Quantidade.
- Durabilidade.
- Estados compatíveis.

**Slot**

- Slot selecionado.
- Colocar.
- Remover.
- Limpar.

**Receitas**

- Importar.
- Ingredientes.
- Resultado.
- Testar.

**Cenários**

- Salvar simulação.
- Carregar simulação.
- Restaurar.

Utilize barras compactas, abas ou seções recolhíveis.

Não colocar tudo em um único formulário gigante com scroll interminável.

### Inspector

Mostrar somente propriedades relevantes inicialmente.

Organizar:

- Transformação.
- Aparência.
- Texto.
- Layout.
- Interação.
- Animação.
- Origem e herança.
- Avançado.

Oferecer busca de propriedades.

Deixar operações de uso frequente visíveis.

Esconder detalhes técnicos avançados em áreas apropriadas, sem impedir seu acesso.

### Layout responsivo

Testar em diferentes tamanhos da janela.

Nenhuma área deve sobrepor botões, cortar textos importantes ou produzir barras de rolagem desnecessárias.

### Contraste

Corrigir texto de baixo contraste em cartões, botões, tooltips e campos, tanto no hover quanto no estado normal.

---

## 11. INTEGRAÇÃO COM A EDIÇÃO VISUAL DE BOTÕES

Depois das correções, quero criar um botão assim:

1. Selecionar ferramenta Botão.
2. Desenhar no preview.
3. O botão aparece no pai correto.
4. O Inspector oferece texto e tipografia.
5. Posso aumentar ou reduzir a fonte.
6. Posso centralizar o texto.
7. Posso ajustar o botão ao texto.
8. Posso redimensionar com Alt.
9. Posso editar size/offset por arraste numérico.
10. Posso trocar textura.
11. Posso configurar states.
12. Posso vincular uma ação ou animação compatível.
13. Posso salvar e exportar.
14. O botão aparece no Minecraft no tamanho e posição corretos.

Esse é um fluxo de aceitação obrigatório.

Não considere o recurso completo apenas porque o botão aparece no preview.

---

## 12. TESTES OBRIGATÓRIOS

### A — Texto e fonte

Criar botão de 120×30.

Inserir texto comprido.

Testar escala, fonte, alinhamento, quebra de linha e ajuste.

Salvar e reabrir.

### B — Alt Resize

Redimensionar a partir de cada lado e canto segurando Alt.

Confirmar que o centro permanece estável.

Repetir com Alt + Shift.

### C — Scrubbing

Mover 10 pixels lentamente.

Confirmar mudança correspondente.

Parar o mouse.

Confirmar que o valor permanece parado.

Mover novamente.

Confirmar que o ajuste recomeça somente com o deslocamento.

### D — Desenho sem seleção indevida

Selecionar um pai.

Ativar ferramenta de desenho.

Desenhar sobre a área de um filho existente.

Confirmar que a ferramenta cria o novo elemento sem selecionar ou mover o filho abaixo.

### E — Beacon

Abrir o exemplo fornecido.

Comparar imagem proporcional no Studio e no Minecraft.

Confirmar correção do esticamento.

### F — Close Button

Exportar uma UI com close button.

Confirmar a posição real no Minecraft.

Repetir com diferentes resoluções e variantes.

### G — Exportar em Resource Pack

Exportar para uma pasta RP sem `ui/`.

Confirmar criação da pasta e dos registros.

### H — UI Defs existente

Exportar para um RP que já possua `_ui_defs.json`.

Confirmar que os registros originais permanecem intactos.

### I — Textura externa

Importar pasta, aplicar uma textura, exportar, verificar cópia e referência.

### J — Conflito de textura

Exportar para pack com caminho já ocupado.

Confirmar que não ocorre sobrescrita inesperada.

### K — Layout

Abrir simulador de itens e Inspector em janelas pequenas.

Confirmar legibilidade, responsividade e ausência de sobreposição.

### L — Regressão

Testar:

- Inventory.
- Beacon.
- Anvil.
- Pocket.
- HUD.
- Server Forms.
- Animações.
- Grid.
- Stack Panel.
- Exportação.
- Presets.

---

## 13. DOCUMENTAÇÃO TÉCNICA E REFERÊNCIAS

Utilize:

[https://wiki.bedrock.dev/json-ui/json-ui-documentation](https://wiki.bedrock.dev/json-ui/json-ui-documentation)

[https://wiki.bedrock.dev/json-ui/json-ui-intro](https://wiki.bedrock.dev/json-ui/json-ui-intro)

[https://github.com/Mojang/bedrock-samples](https://github.com/Mojang/bedrock-samples)

Priorize os arquivos da versão-alvo.

Não use propriedades de versões diferentes indiscriminadamente.

A aparência do Minecraft real é a referência final para a fidelidade quando o jogo está disponível para teste.

O preview deve reproduzir as regras do jogo, inclusive quando elas diferem das convenções de HTML/CSS.

---

## 14. CONTINUAR A MATRIZ DA VERSÃO 0.8

Após concluir estas correções:

1. Atualize `V0.8_REQUIREMENTS`.
2. Atualize `V0.8_PROGRESS`.
3. Atualize `V0.8_TEST_RESULTS`.
4. Atualize `V0.8_BLOCKERS`.
5. Atualize `V0.8_HANDOFF`.
6. Continue imediatamente as demais tarefas pendentes.

Não reinicie a auditoria completa se ela já estiver documentada.

Não marque requisitos como validados sem código, testes e evidências.

Não gere a release 0.8 Beta até concluir e validar o escopo implementável.

### Prioridade persistente

Registre esta etapa como prioridade P0 relacionada à reformulação do workspace e à fidelidade de exportação.

Se novos requisitos forem adicionados depois, continue este trabalho até sua conclusão, salvo instrução explícita de repriorização.

Se atingir o limite técnico da sessão, preserve o estado e registre o próximo passo exato no handoff.

---

## RESULTADO FINAL ESPERADO

Quero um Bedrock UI Studio em que:

- Desenhar controles não cause seleção acidental de outros elementos.
- Os botões possam ser configurados facilmente.
- O texto caiba corretamente.
- A fonte seja editável.
- Alt redimensione simetricamente.
- O Inspector tenha scrubbing numérico natural.
- As imagens respeitem o comportamento proporcional nativo.
- O 9-slice funcione corretamente.
- O close button mantenha sua posição.
- A exportação prepare corretamente um Resource Pack.
- O `_ui_defs.json` seja criado ou atualizado.
- As texturas utilizadas sejam copiadas de maneira segura.
- O layout do Studio seja limpo e minimalista.
- A UI exportada funcione no Minecraft como foi projetada.

**CORRIJA A CAUSA RAIZ, VALIDE NO JOGO QUANDO DISPONÍVEL E CONTINUE A IMPLEMENTAÇÃO DOS DEMAIS REQUISITOS DA VERSÃO 0.8 BETA.**

Não declare conclusão se ainda houver divergências graves entre Studio e Minecraft.

### Uma melhoria extra que eu incluiria no Studio

Modo rápido de criação de botões

Um Inspector compacto para as propriedades que você realmente usa ao criar um botão.

Texto do botão

Escala do texto

1.00×

Ajuste da imagem de fundo

Manter proporção e centralizar

Preencher a área

9-slice (quando configurado)

Meu botão

Escala escolhida: 1.00×

Protótipo de interface, sem alterar seus arquivos. A exportação real deve usar propriedades compatíveis com JSON UI.

Esse é o tipo de experiência que faria diferença: desenhar o botão, selecionar a fonte, ajustar o texto, escolher a imagem e configurar a ação, tudo diretamente no Inspector, sem precisar navegar por vários templates para realizar operações simples.