# CODEX — BEDROCK UI STUDIO 0.8 BETA: COMPATIBILIDADE UNIVERSAL COM ADD-ONS REAIS, RP + BP, BINDINGS, HUD E FIDELIDADE VISUAL

## ORDEM PRINCIPAL

Continue do estado atual do Bedrock UI Studio.

**Não reinicie o projeto. Não gere a release 0.8 Beta ainda. Não considere a implementação concluída apenas porque o JSON é renderizado.**

Integre os requisitos abaixo ao `V0.8_REQUIREMENTS`, preservando todos os IDs anteriores. Atualize o progresso e o handoff.

Tenho três diretórios locais contendo exemplos reais de JSON UI utilizados em add-ons:

```text
C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\BR_RP
C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\BR_BP
C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\Bedrock Ui+ Beta V0.5
```

**Inspecione todos os três diretórios diretamente no ambiente Windows onde o projeto está sendo desenvolvido.**

Esses arquivos devem se tornar uma suíte permanente de testes do Bedrock UI Studio.

O objetivo não é adaptar o aplicativo somente para esses add-ons, mas descobrir e implementar os mecanismos gerais utilizados por eles, permitindo abrir corretamente outros packs desconhecidos.

---

## 1. AUDITORIA COMPLETA DOS TRÊS DIRETÓRIOS

Faça uma análise recursiva de todos os arquivos relevantes.

No Resource Pack, examine:

- Arquivos em `ui/`.
- `_ui_defs.json`.
- `_global_variables.json`.
- Namespaces.
- Definições compartilhadas.
- Templates.
- Factories.
- Collections.
- Variáveis.
- Bindings.
- Animações.
- Texturas e atlas.
- Metadados de textura.
- Arquivos `.lang`.
- Dependências entre arquivos.

No Behavior Pack, examine:

- `manifest.json`.
- Scripts JavaScript.
- Funções `.mcfunction`.
- Comandos.
- Arquivos de configuração.
- Componentes relevantes.
- Mensagens e dados enviados à interface.
- Eventos e integrações que produzam informações consumidas pelo RP.

No Bedrock Ui+ Beta V0.5, identifique especialmente técnicas de composição, modificações, controles reutilizáveis, estados, animações e diferenças entre interfaces.

### Relatório de descoberta

Gere:

`docs/development/V0.8_REAL_ADDON_COMPATIBILITY.md`

Com:

- Arquivos encontrados.
- Quais interfaces existem.
- Como são instanciadas.
- Quais dependências utilizam.
- Quais bindings dependem do Minecraft.
- Como os dados chegam às interfaces.
- Quais recursos o Studio interpreta.
- Quais recursos estão faltando.
- Diferenças entre preview e comportamento esperado.

Não altere os packs originais durante a investigação.

Use cópias temporárias para testes.

---

## 2. ANALISAR O RESOURCE PACK E O BEHAVIOR PACK EM CONJUNTO

Quero que o Studio compreenda relações entre um Resource Pack e seu Behavior Pack correspondente.

Exemplo:

1. Um script do BP envia um texto.
2. Esse texto chega ao Minecraft através de title, subtitle ou actionbar.
3. O RP utiliza um binding para receber o texto.
4. A interface verifica partes desse texto.
5. Um controle passa a aparecer.
6. Uma textura, label, barra ou coleção é atualizada.

O Studio deve tentar reconstruir essa relação.

### Fontes a investigar

- Comandos `title`, `titleraw` e variações relevantes.
- Actionbar.
- Subtitle.
- APIs de script relacionadas à exibição de texto.
- Valores de scoreboard utilizados por mecanismos compatíveis.
- Valores de properties e bindings.
- Condições.
- Prefixos e sufixos.
- Comparações de strings.
- Extrações de texto.
- Conversões numéricas.
- Operações aritméticas.
- Informações associadas a coleções.

Não presuma que qualquer dado usado por um script está automaticamente disponível para JSON UI.

Identifique o caminho efetivo pelo qual o valor chega à interface.

---

## 3. SISTEMA DE DESCOBERTA DE PROTOCOLOS DE UI

Quero uma ferramenta capaz de detectar quando um add-on utiliza textos como protocolo de comunicação com o HUD ou outra interface.

Por exemplo, o BP pode enviar algo conceitualmente semelhante a:

```text
boss:Dragon:75
```

E o RP pode verificar o prefixo `boss:` e extrair informações.

Esse é apenas um exemplo ilustrativo. Descubra os formatos realmente utilizados nos packs fornecidos.

### Implementar análise cruzada

O Studio deve:

1. Identificar strings produzidas pelo BP.
2. Identificar as chamadas que as enviam ao jogador.
3. Localizar bindings que recebem esses dados no RP.
4. Descobrir operações realizadas no texto.
5. Determinar as condições de visibilidade.
6. Determinar os valores consumidos pelos controles.
7. Montar um grafo de dependências.
8. Gerar exemplos de dados simuláveis.

### Inferência controlada

Se encontrar um padrão como:

`PREFIXO + número`

Investigue se esse número controla:

- Progresso.
- Quantidade de itens.
- Estado.
- Texto.
- Coleção.
- Visibilidade.

Não invente a interpretação.

Utilize evidências do BP, do JSON UI e dos bindings.

Quando não houver evidência suficiente, mostre:

**Formato detectado, significado ainda não determinado.**

Permita ao usuário configurar manualmente a interpretação.

---

## 4. VISUALIZADOR DE DADOS DINÂMICOS

Crie no Studio:

**Cenários → Dados externos / BP**

Mostrar os canais e protocolos detectados.

Exemplo de interface:

```text
Canal: Actionbar

Origem:
BR_BP/scripts/...

Consumido por:
BR_RP/ui/hud_screen.json

Padrão detectado:
prefixo + valor

Controles afetados:
3

[Simular mensagem]
[Ver bindings]
[Ver código de origem]
```

Permitir digitar uma mensagem de teste e observar o resultado no preview.

### Simulação em tempo real

Quando o usuário modificar a mensagem:

- Atualizar bindings.
- Atualizar variáveis.
- Atualizar visibilidade.
- Atualizar textos.
- Atualizar imagens.
- Atualizar coleções.
- Atualizar o layout afetado.

Não reconstruir toda a UI desnecessariamente.

### Presets automáticos

A partir dos formatos comprovadamente encontrados no BP, gerar cenários reutilizáveis.

Não depender de um preset programado especificamente para BR_RP.

---

## 5. INTERPRETADOR UNIVERSAL DE BINDINGS

Revise completamente o sistema responsável por resolver bindings e expressões.

Implementar corretamente, conforme as regras da versão-alvo:

- Bindings globais.
- Bindings de visualização.
- Bindings de coleção.
- Bindings de detalhes de coleção.
- Bindings condicionais.
- Referências entre controles.
- Variáveis globais e locais.
- Parâmetros de template.
- Property bags.
- Condições de visibilidade.
- Expressões aritméticas.
- Expressões booleanas.
- Operações de string.
- Conversões de tipos.
- Estados de runtime.

Preservar escopos e ordem de resolução.

### Valores não resolvidos

Se algum binding depender exclusivamente do Minecraft, permitir fornecer um valor de cenário.

Não substitua o binding original por um valor fixo na exportação.

### Diagnósticos

Mostrar:

- Valor declarado.
- Origem.
- Valor simulado.
- Resultado efetivo.
- Controles dependentes.
- Motivo de não resolução.

Não apresentar avisos amarelos desnecessários para bindings válidos que apenas aguardam dados do jogo.

---

## 6. BOSSBAR E RAID BAR — CORREÇÃO PRIORITÁRIA

Atualmente não consigo visualizar corretamente a Bossbar nem a Raid Bar no HUD.

Isso precisa ser investigado até a causa raiz.

### Bossbar

1. Abra o HUD vanilla da versão selecionada.
2. Resolva suas dependências.
3. Localize controles, templates, bindings e coleções ligados à bossbar.
4. Identifique as condições de visibilidade.
5. Descubra os dados necessários.
6. Crie um cenário realista que forneça esses dados.
7. Faça a bossbar aparecer no preview.
8. Permita configurar nome, valor, progresso, quantidade e estados suportados.
9. Valide posição, escala e textura.
10. Teste com múltiplas barras.

Não desenhe uma barra fictícia por cima do HUD.

Utilize a estrutura real.

### Raid Bar

Execute o mesmo procedimento com a Raid Bar.

Descubra como a versão selecionada do Minecraft implementa o indicador e quais dados estão disponíveis.

Não presuma que a Raid Bar utiliza necessariamente a mesma estrutura da bossbar.

Se o recurso não estiver disponível nos Bedrock Samples importados, investigue os recursos efetivamente acessíveis no ambiente de teste e registre a limitação.

### Teste de aceitação

Quero abrir o HUD no Studio, selecionar um cenário correspondente e visualizar a Bossbar e a Raid Bar quando existirem estruturas compatíveis e dados simulados adequados.

Não marque esse requisito como validado até demonstrar o resultado.

---

## 7. CORRIGIR A FIDELIDADE DO INVENTÁRIO DO BR_RP

O inventário do pack:

`C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\BR_RP`

não está visualmente fiel no Studio.

Mas não quero apenas corrigir a aparência desse inventário.

Quero descobrir por que o motor universal de renderização está interpretando essa UI incorretamente.

### Investigue

- Definições e herança.
- Overrides.
- Ordem de desenho.
- Grids.
- Stack Panels.
- Factories.
- Coleções.
- Slots.
- Texturas.
- Atlas.
- 9-slice.
- UV.
- Clipping.
- Anchors.
- Percentuais.
- Dimensionamento dos pais.
- Plataforma Desktop/Pocket.
- Bindings.
- Variáveis.
- Escala da GUI.

### Comparação

Compare:

1. JSON original.
2. Árvore efetiva calculada pelo Studio.
3. Preview normal.
4. Preview In Game.
5. Minecraft real, quando disponível.

Registre divergências geométricas e visuais.

Corrija a causa no renderizador ou na resolução das definições.

Não aplique offsets fixos exclusivos para BR_RP.

---

## 8. HOW TO PLAY MAL ALINHADO

O How to Play apresenta problemas recorrentes de alinhamento.

Utilize seus arquivos vanilla e as variações encontradas nos packs como testes.

Verifique:

- Layout raiz.
- Contêineres.
- Anchors.
- Tamanho de labels.
- Quebra de texto.
- Fontes.
- Textos localizados.
- Imagens.
- Scroll View.
- Clipping.
- Escala.
- Layout responsivo.

Teste diferentes:

- Idiomas.
- Comprimentos de texto.
- Resoluções.
- Proporções de janela.
- Escalas de GUI.

O texto traduzido pode ocupar espaço diferente do texto inglês.

A geometria deve utilizar o texto efetivamente resolvido quando ele influenciar medidas de layout.

Não corrigir apenas para uma resolução ou idioma.

---

## 9. CORRIGIR O TREMOR NO PREVIEW IN GAME

O In Game apresenta tremor e instabilidade visual.

Esse é um bloqueador importante para a 0.8 Beta.

### Investigar

- Recalculo de layout por frame.
- Referências de geometria instáveis.
- Arredondamento alternando entre valores.
- Diferenças de escala.
- DPI.
- Zoom.
- Viewport.
- Mudanças de tamanho por conteúdo.
- Animações concorrentes.
- Reavaliação contínua de bindings.
- Texturas ou fontes carregadas repetidamente.
- Renderização assíncrona fora de ordem.
- Remontagem de componentes.
- Loops de dependência.

### Instrumentar

No Modo Desenvolvedor, mostrar opcionalmente:

- FPS.
- Tempo de layout.
- Quantidade de recomputações.
- Controle responsável por alteração geométrica.
- Bounding box anterior.
- Bounding box atual.
- Binding que provocou a atualização.

### Regra

Se um controle não recebeu nenhuma alteração de dados, animação ou viewport, sua geometria deve permanecer estável.

Não recalcular ou alterar a posição sem motivo.

### Testes

Executar períodos prolongados de preview em:

- Inventory.
- HUD.
- How to Play.
- Start Screen.
- BR_RP.
- Bedrock Ui+.

Confirmar ausência de oscillação visual reproduzível.

---

## 10. COMPATIBILIDADE ESTRUTURAL, NÃO APENAS VISUAL

Quero que o Studio suporte naturalmente as técnicas de JSON UI encontradas nesses add-ons.

Portanto, também precisa funcionar corretamente para:

- Buttons.
- Toggles.
- Checkboxes.
- Inputs.
- Server Forms.
- Action Forms.
- Slots.
- Factories.
- Dynamic collections.
- Textos dinâmicos.
- Animações.
- Templates.
- Variáveis.
- Eventos suportados.
- Dependências entre arquivos.
- Overrides.
- Modifications.
- Estados.
- Scroll.
- Clipping.

### Edição

Não basta renderizar o controle.

Quero conseguir:

1. Selecionar.
2. Inspecionar sua origem.
3. Editar propriedades.
4. Alterar textura.
5. Alterar posição.
6. Alterar texto.
7. Modificar animações.
8. Trabalhar com Grid/Stack Panel.
9. Salvar.
10. Exportar.
11. Reabrir.
12. Manter o comportamento correto no Minecraft.

Quando se tratar de factory ou instância dinâmica, permitir editar o template ou instância contextual compatível sem destruir os bindings.

---

## 11. PRESETS — NÃO ESQUECER

Revise todos os presets já disponibilizados pelo Studio.

Cada preset deve incluir ou resolver suas dependências.

Especialmente:

- Botão normal.
- Close button.
- Toggle.
- Checkbox.
- Radio.
- Input.
- Text Edit.
- Image.
- Label.
- Scroll View.
- Tooltip.
- Grid.
- Stack Panel.
- Controles compostos.
- Controles animados.

### Teste obrigatório por preset

1. Inserir numa UI compatível.
2. Resolver templates.
3. Resolver variáveis.
4. Resolver animações.
5. Resolver texturas.
6. Verificar bindings.
7. Salvar.
8. Exportar.
9. Reabrir.
10. Validar a funcionalidade esperada.

Não gerar propriedades internas inválidas.

Não criar controles que parecem interativos mas não possuem mecanismo válido no jogo.

Quando uma função depender da engine, informar isso claramente.

---

## 12. TESTES AUTOMÁTICOS EXTRAÍDOS DOS PACKS

Crie uma suíte de regressão orientada por arquivos reais.

Para cada UI descoberta nos três diretórios:

- Registrar arquivo.
- Registrar namespace.
- Resolver definições.
- Resolver dependências.
- Montar a árvore.
- Renderizar.
- Registrar diagnósticos.
- Testar diferentes contextos.
- Salvar uma cópia sem alterações.
- Reabrir.
- Verificar preservação.
- Validar exportação.

### Métricas de cobertura

Gerar relatório com:

- Total de arquivos UI encontrados.
- Total de definições.
- Total de tipos de controle.
- Total de propriedades utilizadas.
- Total de propriedades interpretadas.
- Total de bindings identificados.
- Total de bindings simuláveis.
- Total de referências resolvidas.
- Total de referências pendentes.
- Total de telas renderizadas.
- Total de divergências conhecidas.

Esses números devem vir da análise real dos arquivos.

Não invente porcentagens de compatibilidade.

### Testes visuais

Quando possível, produzir screenshots comparáveis de:

- Minecraft original.
- Preview Studio.
- Preview In Game.

Comparar dimensões, posições, clipping e elementos ausentes.

Não utilizar apenas testes de parser como evidência de fidelidade visual.

---

## 13. NÃO FAZER HARDCODING PARA ESTES PACKS

Estes diretórios são casos de teste, não alvos exclusivos.

Não criar:

```text
if pack == "BR_RP":
    fix_inventory()
```

Ou:

```text
if file == "hud_screen.json":
    force_show_bossbar()
```

Em vez disso, implemente:

- Resolvedor de referências.
- Interpretador de bindings.
- Analisador de protocolos.
- Motor de cenários.
- Motor de layout.
- Sistema de instâncias.
- Resolvedor de texturas.
- Sistema de variantes.
- Diagnósticos de runtime.

Os recursos descobertos devem poder ser reutilizados com packs desconhecidos.

### Teste contra hardcoding

Crie fixtures equivalentes usando nomes diferentes de arquivos, namespaces, controles e coleções.

Se o comportamento deixar de funcionar ao renomear estruturas que deveriam ser semanticamente equivalentes, investigue e corrija.

---

## 14. PERFORMANCE E SEGURANÇA

A inspeção de packs grandes não pode congelar o aplicativo.

Utilize:

- Indexação incremental.
- Cache.
- Grafo de dependências.
- Processamento em tarefas apropriadas.
- Cancelamento.
- Limites de memória.
- Virtualização de listas.
- Atualização localizada.

### Análise de scripts

O Studio deve inspecionar scripts do BP estaticamente quando possível.

**Não execute automaticamente JavaScript arbitrário de add-ons dentro do processo principal do aplicativo.**

Quando a análise estática não determinar todos os valores possíveis, permitir captura de exemplos ou configuração manual de cenários.

Não faça suposições inseguras para preencher valores desconhecidos.

Preserve os arquivos originais.

---

## 15. INTEGRAR À MATRIZ V0.8_REQUIREMENTS

Acrescente estas tarefas à matriz atual, preservando os IDs anteriores.

Para cada nova funcionalidade:

- Identificador.
- Descrição.
- Arquivos envolvidos.
- Implementação.
- Teste.
- Evidência.
- Status.

Atualize:

- `V0.8_PROGRESS.md`
- `V0.8_TEST_RESULTS.md`
- `V0.8_BLOCKERS.md`
- `V0.8_HANDOFF.md`

Não conclua o trabalho apenas por criar esses documentos.

Continue implementando.

### Nova condição para a 0.8 Beta

Antes de gerar a release, execute a suíte completa com os três diretórios e registre seus resultados.

Não anuncie compatibilidade de 100% se houver propriedades, bindings ou interfaces não compreendidos.

O objetivo é atingir a maior cobertura possível, mas a compatibilidade declarada deve ser comprovada.

---

## 16. CRITÉRIOS DE ACEITAÇÃO

Esta etapa estará concluída quando:

- [ ] Os três diretórios forem analisados.
- [ ] As interfaces encontradas forem inventariadas.
- [ ] O RP e o BP forem correlacionados.
- [ ] Protocolos de title/actionbar/subtitle identificáveis forem descobertos.
- [ ] O Studio puder simular os dados comprovadamente encontrados.
- [ ] Bindings e expressões suportados forem interpretados corretamente.
- [ ] Bossbar puder aparecer em cenário válido.
- [ ] Raid Bar puder ser simulada quando existir estrutura compatível.
- [ ] O inventário BR_RP tiver suas divergências identificadas e corrigidas no motor geral.
- [ ] How to Play não apresentar desalinhamentos conhecidos nos testes.
- [ ] O In Game não apresentar tremor reproduzível nos cenários testados.
- [ ] Controles dinâmicos continuarem editáveis por mecanismos válidos.
- [ ] Presets possuírem dependências verificadas.
- [ ] A exportação preservar o comportamento suportado.
- [ ] As correções funcionarem também em fixtures com nomes diferentes.
- [ ] O aplicativo permanecer responsivo.
- [ ] Os resultados forem registrados na matriz da 0.8.

---

## 17. ENTREGA E CONTINUIDADE

Não gere a release final enquanto houver bloqueadores críticos pendentes ou requisitos implementáveis dos anexos ainda sem validação.

Se a sessão atingir seu limite técnico:

1. Preserve o código.
2. Atualize o handoff.
3. Registre os testes.
4. Identifique a próxima tarefa exata.
5. Continue na execução seguinte disponível.

Não recomece a análise dos três diretórios a cada sessão; mantenha índices e resultados persistentes.

### Relatório final desta etapa

Apresente:

1. Arquivos e interfaces encontrados nos três diretórios.
2. Protocolos BP → RP descobertos.
3. Bindings implementados.
4. Bossbar e Raid Bar.
5. Correções do inventário BR_RP.
6. Correções do How to Play.
7. Causa raiz do tremor.
8. Correções no motor universal.
9. Presets testados.
10. Resultados de regressão.
11. Limitações reais.
12. Próximas pendências da matriz.

**Depois continue o restante do `V0.8_REQUIREMENTS` até concluir os requisitos da versão 0.8 Beta.**

## REGRA FINAL

**Quero que o Bedrock UI Studio aprenda a interpretar os mecanismos reais usados pelos add-ons, e não apenas reconheça um conjunto fixo de interfaces.**

A compatibilidade deve nascer da compreensão de definições, referências, bindings, dados recebidos do Behavior Pack, factories, coleções, layouts e recursos gráficos.

O Studio precisa permitir visualizar, simular, editar e exportar essas estruturas sem quebrar o comportamento original no Minecraft Bedrock.

**Corrija o motor, não apenas os exemplos. Teste nos três packs reais e use-os para tornar o editor naturalmente compatível com futuros add-ons.**