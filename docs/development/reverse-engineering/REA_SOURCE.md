# CODEX + REA — BEDROCK UI STUDIO 0.8 BETA: ENGENHARIA REVERSA CONTROLADA PARA MÁXIMA FIDELIDADE, COMPATIBILIDADE E DESEMPENHO

## MISSÃO PRINCIPAL

Continue o desenvolvimento do **Bedrock UI Studio** utilizando a REA (Reverse Engineer Anything) como ferramenta especializada de investigação, diagnóstico e validação.

**Não quero outro editor criado do zero. Quero aperfeiçoar ao máximo o projeto existente até que reproduza o comportamento real das JSON UIs do Minecraft Bedrock com a maior precisão tecnicamente alcançável.**

A REA deve ser utilizada para descobrir comportamentos que não estão suficientemente esclarecidos na documentação, principalmente:

- Renderização.
- Bindings.
- Geometria.
- Anchors.
- Layouts.
- Animações.
- Eventos.
- Fonts.
- Imagens e texturas.
- Controles interativos.
- Estados dinâmicos.
- Ciclo de vida das Screens.
- Diferenças Desktop/Pocket.
- Processamento de coleções e factories.
- Relação entre dados recebidos e UI renderizada.

O objetivo é transformar descobertas comprovadas em melhorias permanentes no motor do Studio.

**Não transforme hipóteses de engenharia reversa em regras definitivas sem validação.**

---

## 1. CONTINUE DO ESTADO REAL DO REPOSITÓRIO

O projeto encontra-se aproximadamente na linha interna `0.7.14-beta.3 r15`.

Consulte o estado real antes de começar.

Diretório anteriormente identificado:

`C:\Users\KawEduh.DESKTOP-1MNB16I\AppData\Roaming\Minecraft Bedrock\Users\Shared\games\com.mojang\bedrock-ui-studio`

Não assuma que o checkout ou a versão continuam idênticos sem verificar.

Primeiro:

1. Leia o `SKILL.md` completo da REA.
2. Descubra as ferramentas REA realmente disponíveis nesta sessão.
3. Verifique a versão e o estado da conexão.
4. Leia `V0.8_HANDOFF.md`.
5. Leia `V0.8_BLOCKERS.md`.
6. Leia `V0.8_REQUIREMENTS.json`.
7. Leia `V0.8_FUNCTIONAL_GROUPS.json`.
8. Leia `V0.8_TEST_RESULTS.md`.
9. Execute `git status`.
10. Inspecione as alterações locais antes de modificar arquivos.

Preserve todas as funcionalidades existentes.

Não reinicie a análise que já possui evidências válidas.

### Estado anterior a confirmar

A documentação fornecida registra:

- Matriz com 840 requisitos.
- 791 registros não resolvidos.
- 34 grupos funcionais.
- Auditoria da 0.8 reprovada.
- Build interno r15.
- 341 testes unitários aprovados.
- Monaco ainda não integrado.
- CodeMirror ainda utilizado.
- Problemas de fidelidade, contexto e exportação pendentes.

Esses dados são um ponto de partida, não substituem a inspeção do estado atual.

---

## 2. CONFIGURAR UMA INVESTIGAÇÃO REA REPRODUZÍVEL

Crie ou amplie uma área:

`docs/development/reverse-engineering/`

Arquivos sugeridos:

```text
REA_INVENTORY.md
REA_EVIDENCE.json
REA_HYPOTHESES.md
REA_BEHAVIOR_MATRIX.md
REA_DIFFERENTIAL_TESTS.md
REA_FINDINGS.md
REA_HANDOFF.md
```

Cada descoberta deve registrar:

- Pergunta investigada.
- Versão do Minecraft.
- Arquivo ou módulo analisado.
- Método e ferramenta.
- Evidência reproduzível.
- Interpretação.
- Grau de confiança.
- Limitações.
- Teste necessário.
- Código do Studio relacionado.
- Resultado após a correção.

Utilize estados:

**Observado → Hipótese → Reproduzido → Comparado → Implementado → Validado.**

Não marque algo como comportamento confirmado somente porque encontrou uma string em um executável.

Quando a REA retornar um identificador de evidência, preserve-o no relatório.

A evidência anterior `ev_3d010f21927c1f3875ef836a0260217f752511db35048792304e21ddae47bd19` identifica uma inspeção PE estática; ela não demonstra equivalência do renderizador.

---

## 3. LIMITES E SEGURANÇA DA ENGENHARIA REVERSA

Trabalhe somente com arquivos e instalações legitimamente acessíveis e para análise de interoperabilidade e compatibilidade.

**Não altere os arquivos originais do Minecraft.**

Não:

- Assuma privilégios administrativos desnecessários.
- Modifique permissões de `WindowsApps`.
- Desative Windows Defender ou SmartScreen.
- Contorne DRM ou mecanismos de proteção.
- Injete código no processo do Minecraft.
- Contorne anti-cheat.
- Modifique memória protegida.
- Distribua DLLs, executáveis ou recursos proprietários extraídos.
- Execute scripts desconhecidos de add-ons sem isolamento e autorização.
- Publique material proprietário como parte do Studio.

Priorize:

1. Documentação pública.
2. Bedrock Samples.
3. Arquivos de packs autorizados.
4. Inspeção estática somente leitura.
5. Testes controlados de comportamento visível.
6. Comparação de capturas.
7. Outras técnicas apenas se forem legítimas, necessárias, disponíveis e autorizadas.

Se uma ferramenta REA não funcionar neste Windows, registre a limitação e utilize outra estratégia válida.

Não instale Ghidra, IDA, Kuna ou outros programas sem necessidade justificada e autorização apropriada.

Não invente resultados de decompilação.

---

## 4. MAPEAR OS RECURSOS DA INSTALAÇÃO DO MINECRAFT

A investigação anterior encontrou o pacote:

`Microsoft.MinecraftUWP`

Versão de pacote relatada:

`1.26.5203.0`

Local anteriormente identificado:

`C:\Program Files\WindowsApps\Microsoft.MinecraftUWP_1.26.5203.0_x64__8wekyb3d8bbwe`

Confirme qual versão realmente está instalada antes de utilizar esses dados.

### Recursos encontrados anteriormente

- `vanilla/contents.json`, com 207 entradas declaradas em `ui/`.
- `__brarchive/ui.brarchive`, com 3.227.928 bytes.
- `data/gui/dist`, com recursos HTML, JS, CSS, imagens e fontes.
- Fontes `.ttf`, `.fontdata`, recursos `.bin` e arquivos LANG.

### Investigue a organização dos recursos

Crie um catálogo separando:

**Declarado:** aparece num manifesto ou índice.

**Disponível em arquivo:** existe fisicamente em formato acessível.

**Empacotado:** existe evidência de um contêiner, mas seu conteúdo ainda não foi determinado.

**Resolvido:** o recurso foi localizado e pode ser interpretado.

**Utilizado em runtime:** seu uso foi comprovado no contexto investigado.

**Ausente:** não foi localizado após pesquisa adequada.

Não confunda essas categorias.

### BRArchive

O fato de `ui.brarchive` não ser reconhecido como ZIP não significa que esteja corrompido.

Inspecione somente metadados, cabeçalhos e estruturas acessíveis por métodos permitidos.

Não renomeie para `.zip` e presuma que funcionará.

Não desenvolva um extrator especulativo nem contorne proteções.

Se não houver maneira autorizada e segura de interpretar o arquivo, utilize Bedrock Samples como fonte principal de JSON UI e registre a lacuna.

### Recursos web

A presença de `data/gui/dist` não significa que todos os arquivos sejam utilizados por JSON UI.

Diferencie:

- JSON UI tradicional.
- Ore UI.
- Interfaces renderizadas por componentes web.
- Recursos compartilhados.
- Recursos cuja utilização ainda é desconhecida.

Não misture propriedades dos dois sistemas indiscriminadamente.

---

## 5. CRIAR UM LABORATÓRIO DE COMPARAÇÃO MINECRAFT × STUDIO

Este deve ser o principal produto da investigação.

Quero um ambiente de testes reproduzíveis que compare o Minecraft real com o Bedrock UI Studio.

### Funcionamento

1. Selecionar uma Screen.
2. Identificar versão e recursos utilizados.
3. Preparar cenário equivalente.
4. Capturar imagem de referência do jogo, quando possível.
5. Renderizar o mesmo contexto no Studio.
6. Normalizar resolução lógica e escala de GUI.
7. Comparar geometria e pixels.
8. Identificar divergências.
9. Localizar o mecanismo responsável.
10. Corrigir o Studio.
11. Executar novamente.
12. Armazenar o resultado.

### Comparação geométrica

Registrar:

- Bounding boxes.
- Centros.
- Anchors.
- Dimensões.
- Offsets.
- Interseções.
- Clipping.
- Ordem de desenho.
- Layer.
- Escala.
- Elementos ausentes.

### Comparação visual

Registrar:

- Texturas diferentes.
- Stretch incorreto.
- Proporção.
- Cores.
- Alpha.
- Borrões.
- Fontes.
- Posição de textos.
- Quebra de linha.
- 9-slice.
- Animações.

### Importante

Normalize:

- Resolução.
- Aspect ratio.
- DPI.
- GUI scale.
- Estado da interface.
- Plataforma.
- Idioma.
- Fontes carregadas.
- Dados dinâmicos.

Uma comparação entre dois estados diferentes não deve ser apresentada como erro comprovado do renderizador.

Produza screenshots, overlays, heatmaps e métricas de divergência.

Não declare fidelidade total apenas porque o parser carregou o JSON sem erro.

---

## 6. INVESTIGAR O CICLO REAL DOS BINDINGS

**PRIORIDADE ALTÍSSIMA.**

No arquivo:

`src/reactive.js`

A investigação anterior identificou uma possível divergência com:

`binding_condition: "once"`

O teste isolado retornou primeiro `A` e depois `B`.

Isso indica que o resolvedor não preservou o primeiro valor entre essas chamadas, mas a semântica nativa correspondente ainda não foi comprovada.

### Investigar

- Quando um binding é criado.
- Quando é avaliado.
- Quando é atualizado.
- Quando é invalidado.
- Quando sua instância é destruída.
- Quando é recriado ao reabrir a Screen.
- Comportamento de `once`.
- Condições relacionadas à visibilidade.
- Condições relacionadas a mudanças.
- Bindings de coleções.
- Bindings de ancestrais.
- Valores ausentes.
- Conversões de tipos.
- Escopos.
- Ordem de resolução.

### Estratégia

Monte fixtures pequenas e controladas.

Exemplo:

```text
Valor inicial: A
Atualização: B
Contexto permanece aberto
Contexto fecha
Contexto reabre
```

Meça o comportamento observado no Studio e, quando possível, no Minecraft.

Corrija o motor reativo de forma geral.

Não crie uma exceção exclusiva para `once` sem compreender seu ciclo de vida.

### Resultado desejado

Um sistema reativo que interprete corretamente dados dinâmicos sem reconstruir toda a UI desnecessariamente.

Essa base deve beneficiar:

- Action Forms.
- HUD.
- Bossbar.
- Raid Bar.
- Inventory.
- Chat.
- Factories.
- Coleções.
- Inputs.
- Contextos condicionais.

---

## 7. FIDELIDADE DAS IMAGENS E TEXTURAS

**PRIORIDADE ALTÍSSIMA.**

No arquivo:

`src/renderer.js`

A investigação anterior encontrou um possível problema no tratamento de tiling por eixo.

O renderer aparentemente repete uma textura nos dois eixos mesmo quando a configuração pretende repetir somente em X ou Y.

### Investigue e valide

- `tiled: "x"`.
- `tiled: "y"`.
- Repetição em ambos os eixos.
- `keep_ratio`.
- `fill`.
- `nineslice_size`.
- `bilinear`.
- UV.
- UV size.
- Spritesheets.
- Flipbook.
- Atlas.
- Clipping.
- Escala efetiva.
- Proporção original.
- Imagens herdadas.

### Casos obrigatórios

**Beacon:** imagem desenhada com proporção diferente do Minecraft.

**Botões:** backgrounds distorcidos ao redimensionar.

**Close button:** posição divergente.

**Inventory:** texturas e alinhamento diferentes.

**OreUI_API_RP:** estabilidade e fidelidade visual.

### Solução

Centralize a lógica de geometria de imagens por capacidade.

Não trate todas as imagens como CSS `background-size: 100% 100%`.

O comportamento depende das propriedades efetivas do controle e da versão-alvo.

Quando o jogo preservar proporção e centralizar a imagem, o Studio deve reproduzir esse resultado.

Quando houver 9-slice, as bordas devem se manter corretas.

Quando houver tiling apenas horizontal, não repetir verticalmente.

Utilize comparação de pixels e fixtures pequenas.

---

## 8. FONTES, MÉTRICAS E ALINHAMENTO DE TEXTO

Investigue os recursos de fonte disponíveis e as diferenças observáveis no Minecraft.

O Studio precisa aproximar corretamente:

- Largura efetiva do texto.
- Altura da linha.
- Escala da fonte.
- Alinhamento vertical.
- Alinhamento horizontal.
- Shadow.
- Quebra de linha.
- Caracteres especiais.
- Fontes de pixel art.
- Fontes alternativas.
- LANG.
- Medições usadas no layout.

### Casos principais

- Texto do botão não cabe dentro do botão.
- How to Play desalinhado.
- Textos mudam de posição com idioma.
- Fonts aparecem borradas.
- Texto treme no In Game.
- Labels de templates herdados não possuem Inspector intuitivo.

### Resultado desejado

Um sistema de tipografia centralizado, utilizado pelo preview, ferramentas de desenho e Inspector.

Forneça ferramentas fáceis para:

- Alterar fonte.
- Alterar tamanho.
- Alterar escala.
- Centralizar.
- Alinhar ao topo/esquerda.
- Ajustar texto ao botão.
- Identificar overflow.

Não copie fontes proprietárias para distribuição sem permissão.

---

## 9. ANIMAÇÕES E INTERPOLAÇÃO

**PRIORIDADE ALTA.**

No arquivo:

`src/animations.js`

A investigação anterior identificou que `spring` é aproximado por interpolação linear.

Esse fallback não deve ser silencioso.

### Investigue

- Easing.
- Spring.
- Bounce.
- Elastic.
- Interpolação de offset.
- Interpolação de size.
- Interpolação de alpha.
- Color.
- Animation chains.
- Play events.
- Reset events.
- Eventos finais.
- Flipbook.
- Aseprite.
- Loop.
- Hold.
- Reprodução única.
- Condições para reinício.

### Objetivo

Implementar cada comportamento quando houver evidência técnica suficiente.

Quando a curva nativa não puder ser reproduzida com segurança, indicar:

**Simulação aproximada — curva nativa não validada.**

Não gerar propriedades inválidas.

### Integração visual

Preservar:

- Timeline.
- Auto-key.
- Playhead.
- Keyframes.
- Edição diretamente pelo preview.
- Undo/Redo.
- Criação de animações.
- Loop.
- Reprodução.
- Saída clara do modo Animações.

Use o resultado da REA para melhorar o motor, não apenas para produzir um relatório.

---

## 10. INTERAÇÕES, FOCO E MAPEAMENTO DE BOTÕES

**PRIORIDADE ALTA.**

No arquivo:

`src/interaction.js`

A investigação anterior encontrou cobertura parcial de interações e mapeamentos.

### Investigue

- Mouse.
- Teclado.
- Controle.
- Touch.
- Hover.
- Pressed.
- Focus.
- Toggle.
- Checkbox.
- Radio.
- Edit Box.
- Button mappings.
- Screen close.
- Navegação entre controles.
- Ações associadas a animações.
- Estados de acessibilidade.

### Testes

Crie matrizes equivalentes para as entradas disponíveis.

Por exemplo:

```text
Botão normal
Mouse hover → estado esperado
Mouse click → evento esperado
Teclado → foco/ativação
Controle → navegação/ativação
Touch → ação compatível
```

Não assuma que mouse, touch e controle oferecem exatamente os mesmos estados.

### Editor de ações

Utilize as descobertas para aperfeiçoar:

**Interações → + Adicionar ação**

Permitir ligações visualmente configuráveis que correspondam a mecanismos válidos do JSON UI.

Exemplos:

- Botão → iniciar animação.
- Toggle → alterar visibilidade.
- Checkbox → alterar estado.
- Binding → ativar variante.
- Evento compatível → mostrar painel.
- Close button → ação real de fechamento no contexto suportado.

Não criar um sistema fictício de JavaScript embutido no JSON exportado.

---

## 11. INTERPRETAR A COMPOSIÇÃO REAL DAS SCREENS

Investigue por que a mesma tela pode apresentar contextos diferentes.

Exemplos:

- Inventory.
- Crafting Table.
- Furnace.
- Anvil.
- Beacon.
- Server Forms.
- Action Forms.
- Chat.
- HUD.
- How to Play.
- Pocket.

### Investigue

- Screen roots.
- Screen Contents.
- Instâncias locais.
- Definições compartilhadas.
- Factories.
- Collections.
- Modifications.
- Templates.
- Namespace.
- Variáveis.
- Condições.
- Estados de plataforma.
- Ciclo de vida dos controles.

### Editor visual

As descobertas devem melhorar o sistema de Contextos.

Quero conseguir:

1. Escolher uma Screen.
2. Identificar contextos reais.
3. Ver bindings disponíveis.
4. Selecionar um contexto.
5. Editar os controles correspondentes.
6. Criar variantes condicionais.
7. Simular dados.
8. Salvar e exportar mudanças válidas.

### Caso importante

Uma Furnace com um título ou estado especial pode apresentar um layout alternativo **somente se o dado necessário estiver realmente disponível ao JSON UI do contexto**.

Se não houver esse dado, investigar alternativas compatíveis e documentar a limitação.

Não inventar condições que só funcionam no preview.

---

## 12. RP + BP E ANÁLISE DE ADD-ONS REAIS

Use os diretórios:

```text
C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\BR_RP
C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\BR_BP
C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\Bedrock Ui+ Beta V0.5
C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\pastazita_da_ui\ui
```

O relatório anterior já encontrou relações de manifest entre BR_RP e BR_BP, além de muitos candidatos a canais de title/actionbar.

Não repita todo esse inventário sem necessidade.

### Próximo passo

Investigue os casos concretos em que:

1. O BP produz dados.
2. O jogo os entrega a um canal.
3. O RP recebe os dados.
4. Bindings os interpretam.
5. Controles mudam.
6. O layout é atualizado.

### Criar laboratório de dados

Permitir selecionar um protocolo encontrado.

Exibir:

- Fonte.
- Binding.
- Expressão.
- Condição.
- Controle afetado.
- Valor efetivo.
- Resultado visual.

Permitir simulação controlada.

### Análise de scripts

Realizar inspeção estática.

Não executar automaticamente scripts arbitrários de terceiros.

Diferenciar:

- String encontrada.
- Produtor candidato.
- Fluxo provável.
- Protocolo confirmado.
- Protocolo validado no runtime.

Não confundir centenas de chamadas com centenas de protocolos independentes.

---

## 13. BOSSBAR E RAID BAR

Essas funcionalidades continuam importantes.

Utilize os recursos vanilla e os packs reais para localizar:

- Definições.
- Coleções.
- Templates.
- Bindings.
- Condições de visibilidade.
- Valores esperados.
- Texturas.
- Layout.
- Animações.

### Resultado esperado

No HUD do Studio, disponibilizar cenários que permitam visualizar:

- Bossbar.
- Raid Bar.
- XP.
- Hotbar.
- Outros componentes realmente presentes.

Não desenhe uma barra estática fictícia para dizer que resolveu o problema.

Monte a composição real e forneça dados simulados adequados.

Se a Screen depender de dados do jogo que não podem ser capturados nessa investigação, documente a fonte esperada e permita configurá-los manualmente.

---

## 14. PERFORMANCE, REATIVIDADE E TREMOR

**ESTA É UMA DAS PRIORIDADES MAIS IMPORTANTES DE TODA A INVESTIGAÇÃO.**

O projeto já possui caches e atualização incremental.

Amplie esses sistemas, não os substitua indiscriminadamente.

### Problemas principais

- In Game pesado.
- Input causando travamentos.
- Redraws excessivos.
- Texto tremendo.
- Layout oscilando.
- Canvas mudando de tamanho.
- Mudanças de zoom.
- Fontes recarregadas.
- Bindings provocando recomputações.
- Texturas carregadas repetidamente.

### Estado anterior

O r15 corrigiu um problema de autofit e apresentou estabilidade em cenários específicos.

**Isso não significa que todo tremor esteja corrigido.**

Comece reproduzindo os cenários que ainda falham.

### Instrumentação

Registre por frame, quando necessário:

- Bounding boxes.
- Client rect.
- Canvas backing store.
- Resolução lógica.
- Zoom.
- Scrollbars.
- Estado da Screen.
- Bindings atualizados.
- Tempo de layout.
- Tempo de pintura.
- Memória.
- Eventos de input.
- Recomputações.

### Regra

Se nada relevante mudou, o mesmo controle deve manter geometria consistente.

Não recrie a árvore inteira por cada tecla digitada.

Não use debounce para esconder perda de desempenho se isso comprometer a semântica dos dados.

### Evidência

Compare:

- Antes.
- Depois.
- Fonte.
- ASAR.
- Executável portátil.
- Mesmo cenário.
- Mesmas condições.

Não apresente FPS de janela pausada como prova de performance durante interação real.

---

## 15. WORKSPACE, INSPECTOR E FERRAMENTAS VISUAIS

Utilize as descobertas da REA para melhorar o editor existente.

A interface deve permanecer:

- Limpa.
- Rápida.
- Responsiva.
- Inspirada na organização do Blockbench.
- Visualmente consistente com a inspiração Ore UI.
- Baseada em ferramentas reais, não em demonstrações superficiais.

### Ferramentas essenciais

- Desenhar controles por arraste.
- Selecionar pais invisíveis.
- Editar propriedades herdadas.
- Ajustar texto do botão.
- Scrubbing numérico.
- Alt para redimensionamento simétrico.
- Snap e alinhamento.
- Reorganizar Grid/Stack.
- Inserir close button funcional.
- Configurar ações.
- Configurar condições.
- Selecionar variantes.
- Editar animações.
- Localizar referências.
- Exportar pack com dependências.

### Inspector

Cada propriedade deve informar:

- Valor declarado.
- Valor efetivo.
- Origem.
- Escopo.
- Variável associada.
- Binding associado.
- Limitação conhecida.
- Evidência técnica, quando relevante.

Uma descoberta da REA deve tornar as propriedades mais compreensíveis para o usuário, não mais difíceis.

---

## 16. MELHORAR O CATÁLOGO DE COMPATIBILIDADE POR VERSÃO

Crie ou amplie um catálogo versionado.

Ele deve reunir:

- Tipos de controle.
- Propriedades.
- Tipos de dados.
- Valores válidos.
- Bindings.
- Contextos.
- Fontes.
- Texturas.
- Animações.
- Interações.
- Limitações.
- Diferenças entre versões.

Classifique a origem de cada informação:

- Documentação oficial.
- Bedrock Wiki.
- Bedrock Samples.
- Observação controlada no Minecraft.
- Inspeção estática REA.
- Hipótese ainda não validada.

### Integração

O catálogo deve alimentar:

- Monaco/Autocomplete.
- Inspector.
- Presets.
- Diagnósticos.
- Editor de animações.
- Gerenciador de Contextos.
- Ajuda.
- Tutorial.

Não invente funções ou propriedades para preencher o catálogo.

Não confunda Ore UI com JSON UI.

---

## 17. PRESETS VALIDADOS COM COMPORTAMENTO NATIVO

Aproveite a REA para investigar como os presets existentes devem ser compostos.

Priorize:

- Button.
- Close Button.
- Label.
- Image.
- Panel.
- Grid.
- Stack Panel.
- Scroll View.
- Tooltip.
- Toggle.
- Checkbox.
- Radio.
- Input.
- Edit Box.
- Controles animados.
- Controles com bindings.
- Controles condicionais.

### Cada preset deve

1. Criar a estrutura JSON correta.
2. Resolver referências.
3. Resolver variáveis.
4. Preservar o pai.
5. Utilizar coordenadas corretas.
6. Respeitar a geometria nativa.
7. Ter estados compatíveis.
8. Preservar eventos funcionais.
9. Salvar e reabrir.
10. Exportar com dependências.

Não considere um preset válido só porque aparece no preview.

---

## 18. EXPORTAÇÃO E FIDELIDADE

A REA deve ajudar a corrigir o significado das propriedades exportadas.

### Casos prioritários

- Botão desenhado aparece fora do inventário.
- Close button muda de posição.
- Imagem do Beacon aparece esticada.
- Texto do botão não cabe.
- Geometria diverge em Pocket.
- Factories perdem comportamento.
- Bindings ficam sem origem.
- Texturas externas não são copiadas.
- UI Defs ficam incompletos.

### Exportação para Resource Pack

Preservar:

- Estrutura `ui/`.
- `_ui_defs.json`.
- Namespaces.
- Dependências.
- Texturas.
- Animações.
- LANG.
- Referências válidas.

Detectar Resource Pack versus Behavior Pack.

Nunca substituir arquivos originais sem controle de conflitos, backup e confirmação apropriada.

Use testes com arquivos exportados e com o Minecraft quando disponível.

---

## 19. MÉTODO DE INVESTIGAÇÃO — UMA DIFERENÇA POR VEZ

**Não faça uma varredura indiscriminada de todas as 207 ferramentas REA.**

Descubra as capacidades disponíveis e escolha a menor ferramenta adequada para cada pergunta.

Exemplo:

### Hipótese

`binding_condition: "once"` possui ciclo de vida diferente do Studio.

### Procedimento

1. Criar fixture mínima.
2. Medir comportamento atual do Studio.
3. Consultar documentação e Samples.
4. Inspecionar evidência estática pertinente, se necessário e permitido.
5. Observar comportamento correspondente no jogo, quando possível.
6. Comparar.
7. Implementar correção generalizável.
8. Adicionar teste.
9. Registrar evidência.
10. Continuar.

### Outro exemplo

O Studio repete textura nos dois eixos.

1. Criar fixture `tiled: "x"`.
2. Criar fixture `tiled: "y"`.
3. Renderizar no Studio.
4. Comparar com comportamento nativo disponível.
5. Corrigir o renderer.
6. Testar também 9-slice, `keep_ratio` e clipping.
7. Confirmar ausência de regressão.

**Cada investigação deve resultar em conhecimento verificável ou em um bloqueador bem documentado.**

---

## 20. MATRIZ DE DIFERENÇAS NATIVAS

Crie uma matriz técnica com colunas:

| Recurso | Studio atual | Evidência Minecraft | Diferença | Confiança | Código | Teste | Estado |
|---|---|---|---|---|---|---|---|

Inclua pelo menos:

- Binding `once`.
- Condições de visibilidade.
- Atualização de coleções.
- Tiling X/Y.
- Keep ratio.
- Fill.
- 9-slice.
- Font metrics.
- Text alignment.
- Close button anchors.
- Grid.
- Stack Panel.
- Factory.
- Animation spring.
- Play events.
- Focus.
- Mouse mappings.
- Controller mappings.
- Pocket.
- Bossbar.
- Raid Bar.
- Input.
- Screen lifecycle.

Não preencha valores desconhecidos com conclusões especulativas.

---

## 21. PRIORIZAÇÃO AUTOMÁTICA POR IMPACTO

Use os seguintes critérios para escolher a próxima investigação:

1. Afeta muitas interfaces?
2. Produz JSON inválido ou incompatível?
3. Causa travamento?
4. Gera divergência visível no Minecraft?
5. Impede edição de controles?
6. Existe evidência que permita corrigir?
7. É possível criar teste automatizado?
8. A correção beneficia packs desconhecidos?

### Ordem inicial sugerida

**P0 — Estabilidade e In Game**

Corrigir tremor residual, zoom, input e renderizações excessivas.

**P0 — Fidelidade estrutural**

Anchors, parents, size, offset, layer e exportação.

**P0 — Bindings**

Ciclo de vida, dependências, coleções e cenários.

**P1 — Imagens**

Tiling, proporção, fill, 9-slice, UV e filtros.

**P1 — Textos**

Fonts, dimensões e alinhamento.

**P1 — Interações**

Mouse, teclado, controle e presets.

**P1 — Animações**

Interpolação e eventos.

**P1 — Contextos**

Screen Contents, HUD e Action Forms.

**P2 — Ferramentas de produtividade**

Melhorias de Inspector, documentação, assistentes e catálogo.

Ajuste a ordem quando as evidências demonstrarem uma dependência técnica mais urgente.

---

## 22. REGRESSÃO COM OS PACKS REAIS

Execute testes usando:

- Vanilla Bedrock Samples.
- BR_RP.
- BR_BP.
- Bedrock Ui+ Beta V0.5.
- PokéCraft ou outros packs já importados.
- OreUI_API_RP, quando disponível.

A suíte deve incluir:

- Inventory.
- Crafting Table.
- Beacon.
- Anvil.
- Furnace.
- HUD.
- Bossbar.
- Raid Bar.
- Chat.
- Server Forms.
- How to Play.
- Pocket.
- UI customizada com botão desenhado.
- UI com bindings condicionais.
- UI com animações.

### Fixtures antiharcode

Crie cenários equivalentes com nomes de arquivos, namespaces e aliases diferentes.

Uma correção não pode depender exclusivamente de `BR_RP`, `inventory_screen.json` ou do nome de uma definição específica.

---

## 23. INTEGRAR DESCOBERTAS À MATRIZ 0.8

Cada correção derivada da REA deve atualizar:

`V0.8_REQUIREMENTS.json`

`V0.8_FUNCTIONAL_GROUPS.json`

`V0.8_PROGRESS.md`

`V0.8_TEST_RESULTS.md`

`V0.8_BLOCKERS.md`

`V0.8_HANDOFF.md`

Não apague IDs anteriores.

Adicione identificadores próprios para descobertas novas, por exemplo:

`REA-001`, `REA-002`, `REA-003`.

Relacione cada descoberta aos requisitos da matriz que ela ajuda a atender.

Não marque um grupo amplo como validado após corrigir apenas um caso.

### Handoff

Ao encerrar uma etapa, registre:

- Problema investigado.
- Evidências.
- Arquivos modificados.
- Testes.
- Estado.
- Próxima hipótese.
- Próxima ação exata.

Se a sessão atingir o limite técnico, preserve o trabalho e deixe o handoff completo.

Não prometa continuar em segundo plano se o ambiente não oferecer essa capacidade.

---

## 24. CRITÉRIOS DE ACEITAÇÃO

A integração da REA estará produzindo resultados quando:

- [ ] A instalação e os recursos forem catalogados com proveniência.
- [ ] Arquivos declarados, empacotados e acessíveis forem diferenciados.
- [ ] Houver matriz reproduzível de diferenças Minecraft × Studio.
- [ ] O ciclo de bindings for testado com estados reais.
- [ ] `once` tiver semântica investigada e validada.
- [ ] O renderer respeitar tiling por eixo nos casos suportados.
- [ ] Imagens proporcionais e 9-slice corresponderem ao comportamento do jogo.
- [ ] Textos utilizarem métricas mais fiéis.
- [ ] A geometria de controles desenhados corresponder ao JSON exportado.
- [ ] Close buttons preservarem posição em casos testados.
- [ ] Animações tenham interpolação documentada e validada.
- [ ] Inputs não causem reconstruções desnecessárias.
- [ ] Foco e button mappings tenham testes equivalentes.
- [ ] Bossbar/Raid tenham cenários baseados em estruturas reais.
- [ ] O Inspector mostre origem e valores efetivos.
- [ ] Presets exportem estruturas compatíveis.
- [ ] Não existam correções exclusivas de nomes de packs.
- [ ] Os testes anteriores continuem passando.
- [ ] Haja comparações reais do jogo quando disponíveis.
- [ ] As limitações ainda não comprovadas sejam explicitamente identificadas.

Esses itens não substituem os requisitos anteriores da versão 0.8.

---

## 25. RELATÓRIO DE CADA CICLO

Após cada ciclo técnico concluído, registre de forma concisa:

**Pergunta investigada:** o que queríamos descobrir.

**Ferramenta REA utilizada:** ferramenta real e operação executada.

**Evidência:** arquivos, offsets, identificadores ou capturas relevantes, sem redistribuir conteúdo proprietário.

**Conclusão:** o que foi demonstrado.

**Grau de confiança:** alto, médio ou baixo.

**Código modificado:** localização concreta.

**Teste:** método e resultado.

**Impacto:** quais interfaces foram beneficiadas.

**Pendências:** o que ainda falta.

Não crie relatórios enormes se os resultados puderem ser registrados de maneira compacta e rastreável.

Dedique os recursos de execução principalmente a testes, implementação e correção.

---

## 26. ENTREGA FINAL DA 0.8 BETA

A REA é uma ferramenta auxiliar do desenvolvimento, não uma justificativa para lançar uma versão prematura.

A release `0.8_beta` continua sujeita à auditoria completa do projeto.

Somente após os critérios de lançamento aprovados:

1. Execute regressão final.
2. Verifique funcionalidades pendentes.
3. Confirme fidelidade nos casos disponíveis.
4. Valide exportação.
5. Gere executável Windows.
6. Teste inicialização.
7. Calcule SHA-256.
8. Prepare release notes.
9. Gere relatório de compatibilidade.
10. Identifique limitações não resolvidas.

Não anuncie compatibilidade de 100% com qualquer UI sem evidência abrangente.

Não inclua componentes proprietários extraídos do Minecraft no executável distribuído.

Mantenha a base do código privada conforme a configuração do projeto.

---

# REGRA FINAL ABSOLUTA

**UTILIZE A REA PARA DESCOBRIR O COMPORTAMENTO REAL DO MINECRAFT E TRANSFORMAR ESSE CONHECIMENTO EM MELHORIAS UNIVERSAIS NO BEDROCK UI STUDIO.**

Não quero apenas decompilações, relatórios ou listas de possíveis problemas.

Quero:

- Um motor de JSON UI mais fiel.
- Um preview que corresponda melhor ao Minecraft.
- Um In Game estável e leve.
- Bindings corretamente interpretados.
- Factories e coleções dinâmicas funcionais.
- Animações mais precisas.
- Texturas proporcionais.
- Fontes e alinhamentos corretos.
- Controles interativos válidos.
- Melhor Inspector.
- Presets realmente utilizáveis.
- Edição de qualquer UI compatível, sem hardcoding.
- Exportação correta.
- Testes reais.

**PRESERVE A ARQUITETURA EXISTENTE, INVESTIGUE COM EVIDÊNCIAS, CORRIJA A CAUSA RAIZ, TESTE NO MINECRAFT QUANDO POSSÍVEL E CONTINUE OS REQUISITOS DA VERSÃO 0.8 BETA ATÉ SUA CONCLUSÃO.**

Comece pelo `V0.8_HANDOFF.md` atual, confirme o estado r15 ou posterior e investigue o primeiro bloqueador P0 ainda reproduzível.

**Não recomece o projeto. Não abandone ferramentas existentes. Não confunda hipótese com descoberta confirmada. Não libere a 0.8 prematuramente.**