Essa é uma das funcionalidades mais importantes que faltam no Bedrock UI Studio 0.8 Beta: um Sistema Visual de Contextos Condicionais, capaz de usar bindings, títulos, variáveis e dados do Minecraft para decidir qual interface ou elemento deve aparecer.

Por exemplo, a [Bedrock Wiki](https://wiki.bedrock.dev/json-ui/modifying-server-forms?utm_source=chatgpt.com) documenta o uso de `#title_text` para identificar Action Forms e exibir controles específicos. Também documenta renderização condicional por bindings e uso de factories para conteúdo dinâmico.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://wiki.bedrock.dev\&sz=32)

Bedrock Wiki

+2



A ideia é você conseguir configurar visualmente algo assim:

Exemplo: contextos de uma fornalha

Tela: Furnace

Valor observado

Título / binding disponível

Condição

Igual a "Fornalha Especial"

Verdadeiro → Mostrar layout especial

Falso → Mostrar fornalha normal

Exemplo do editor desejado. A condição só poderá funcionar no jogo se o contexto Furnace disponibilizar o dado necessário a um binding compatível.

O Codex deve implementar esse recurso como um sistema universal, não uma opção exclusiva de Furnace ou Action Forms.

# CODEX — BEDROCK UI STUDIO 0.8 BETA: SISTEMA UNIVERSAL DE CONTEXTOS CONDICIONAIS POR BINDINGS

## MISSÃO

Continue a implementação do Bedrock UI Studio de onde parou, preservando todo o código e as alterações existentes.

Adicione este requisito à matriz `V0.8_REQUIREMENTS` e continue o desenvolvimento normalmente.

**Não gere a versão 0.8 Beta até concluir e validar os requisitos implementáveis dos anexos anteriores e deste complemento.**

Quero uma funcionalidade visual que permita modificar a aparência e a composição de qualquer UI ou controle com base nos dados realmente disponíveis por bindings, variáveis, títulos, coleções e estados do Minecraft.

O objetivo é permitir que uma mesma tela apresente diferentes interfaces dependendo de seu contexto.

Exemplos:

- Action Form com título específico → interface personalizada.
- Action Form com outro título → outra interface.
- Furnace com nome específico, quando esse dado for acessível → layout especial.
- Furnace comum → layout original.
- Inventory com condição específica → painel alternativo.
- Anvil com valor ou estado específico → controles diferentes.
- HUD com binding atualizado → mostrar um painel.
- Checkbox marcado → trocar visual de um controle, se suportado.
- Coleção com determinados dados → utilizar variante compatível.

**Quero configurar essas condições visualmente, sem precisar escrever todos os bindings manualmente.**

---

## 1. ANALISAR OS ADD-ONS REAIS

Investigue:

`C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\BR_RP`

`C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\BR_BP`

`C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\Bedrock Ui+ Beta V0.5`

`C:\Users\KawEduh.DESKTOP-1MNB16I\Downloads\pastazita_da_ui\ui`

Esses diretórios contêm exemplos reais e devem ser usados para identificar técnicas de renderização condicional.

Analise especialmente:

- Action Forms personalizados.
- Formulários de PokéCraft ou sistemas semelhantes.
- Comparações de títulos.
- Factories.
- Coleções dinâmicas.
- Variáveis e substituições.
- Bindings globais e locais.
- Condições de visibilidade.
- Modificações de templates.
- Protocolos de texto provenientes do BP.
- Propriedades de contêiner.
- Variantes de tela.

Não presuma que qualquer exemplo específico esteja presente antes de inspecionar os arquivos.

Não altere os arquivos originais.

---

## 2. CRIAR UM EDITOR VISUAL DE REGRAS

Adicionar uma ferramenta:

**Contextos → Regras condicionais**

Também disponível no Inspector:

**Comportamento → + Adicionar condição**

O editor deve permitir selecionar:

### Fonte dos dados

- Binding global.
- Binding do controle.
- Binding de ancestral.
- Propriedade efetiva.
- Variável.
- Valor de coleção.
- Índice da coleção.
- Título de Action Form.
- Texto de label, se acessível.
- Actionbar ou title da HUD.
- Estado de toggle.
- Estado de checkbox.
- Outro dado realmente exposto.

### Condição

- Igual.
- Diferente.
- Contém texto.
- Não contém.
- Maior que.
- Menor que.
- Maior ou igual.
- Menor ou igual.
- Verdadeiro.
- Falso.
- E.
- Ou.
- Não.

Oferecer operações adicionais somente quando forem traduzíveis para expressões válidas da versão de JSON UI selecionada.

Não exportar operadores exclusivos do editor, como regex arbitrária, se não houver representação equivalente válida.

### Resultado

- Mostrar controle.
- Ocultar controle.
- Alternar composição visual.
- Mostrar template específico.
- Aplicar estado visual compatível.
- Usar uma variante de tela.
- Exibir outro grupo de controles.
- Atualizar propriedades efetivamente vinculáveis.

---

## 3. EXEMPLO: ACTION FORM COM TÍTULOS DIFERENTES

Quero abrir `server_form.json` e criar contextos visuais.

Exemplo:

**Contexto A**

Título contém `Pokedex`

Mostrar a UI da Pokédex.

**Contexto B**

Título contém `Pokemon Storage`

Mostrar a UI de armazenamento.

**Contexto C**

Título contém `Pokemon Shop`

Mostrar uma loja personalizada.

**Contexto padrão**

Mostrar o Action Form normal.

### Funcionamento esperado

1. Abro Server Forms.
2. Clico em Gerenciar Contextos.
3. Clico em Adicionar contexto.
4. Escolho a fonte `#title_text`, quando realmente disponível.
5. Configuro a condição.
6. Seleciono ou crio a composição correspondente.
7. Edito seus controles no preview.
8. Salvo.
9. O Studio gera os bindings, referências e modifications válidos.
10. Testo alterando o título simulado.
11. Exporto.
12. Confirmo o funcionamento no Minecraft.

Preservar:

- Botões funcionais.
- IDs e índices de resposta.
- Coleções.
- Factories.
- Bindings.
- Labels.
- Valores recebidos do servidor.

Evitar sobreposição entre o formulário customizado e o formulário original.

---

## 4. EXEMPLO: FURNACE PERSONALIZADA

Quero poder personalizar uma fornalha com base em seu nome ou outro valor disponível.

Exemplo conceitual:

```
Furnace
│
├── Nome = "Fornalha Especial"
│   └── Mostrar interface especial
│
├── Nome = "Fornalha Industrial"
│   └── Mostrar interface industrial
│
└── Caso padrão
    └── Mostrar interface vanilla
```

### Investigação obrigatória

Descubra se o título personalizado da fornalha está realmente disponível ao JSON UI da versão selecionada.

Não presuma que `#output_name` seja o nome da fornalha: esse binding pode representar outro dado do contexto.

Se o nome desejado não estiver disponível:

1. Investigue os bindings realmente expostos.
2. Analise os mecanismos compatíveis encontrados nos packs.
3. Verifique se o RP e o BP podem fornecer um sinal utilizável.
4. Ofereça usar outro valor comprovadamente acessível.
5. Documente quando o comportamento exigir integração externa.

Não implemente uma condição que só funciona no preview e não tem origem real dentro do jogo.

---

## 5. SISTEMA UNIVERSAL PARA QUALQUER CONTROLE

Não quero restringir esse recurso a telas inteiras.

Quero selecionar qualquer elemento e adicionar uma condição.

Exemplos:

- Uma imagem aparece se um valor for verdadeiro.
- Um label aparece se o título contiver determinado texto.
- Um painel fica oculto se o estado mudar.
- Um background alternativo aparece se um binding tiver certo valor.
- Uma barra muda visualmente conforme um progresso.
- Um botão usa outro estado visual se uma condição for atendida.

O sistema deve funcionar com qualquer tipo de controle **quando as propriedades e os bindings disponíveis permitirem a operação**.

Não inventar suporte universal para propriedades que a engine não permite alterar dinamicamente.

---

## 6. GERENCIADOR DE VARIANTES POR CONTEXTO

Adicionar:

**Contextos → Variantes**

Uma variante é uma composição ou conjunto de controles ativado por uma regra.

Exemplo:

```
Inventory Screen
├── Inventário normal
├── Crafting 2x2
├── Crafting Table 3x3
├── Variante personalizada A
└── Variante personalizada B
```

Permitir:

- Criar variante.
- Duplicar variante.
- Renomear.
- Editar no preview.
- Alterar condição.
- Definir prioridade.
- Definir fallback.
- Selecionar variante.
- Abrir definição de origem.
- Ver dependências.
- Excluir com segurança.

### Edição isolada

Se duas variantes usam o mesmo template, oferecer:

**Editar somente esta variante**

ou

**Editar definição compartilhada**

Quando for necessário duplicar ou especializar uma definição para isolar mudanças, gerar referências válidas e preservar os outros contextos.

Não alterar silenciosamente todas as telas.

---

## 7. RESOLVER CONFLITOS ENTRE CONDIÇÕES

Duas regras podem ser verdadeiras ao mesmo tempo.

Exemplo:

- Título contém `Pokemon`.
- Título contém `Pokemon Shop`.

O sistema precisa detectar a sobreposição.

Implementar:

- Prioridade.
- Ordem de avaliação.
- Condições mutuamente exclusivas.
- Contexto padrão.
- Diagnóstico de regras conflitantes.

O comportamento visualizado no Studio deve corresponder ao comportamento serializado em JSON UI.

Não implementar prioridade apenas na simulação se o mecanismo exportado não a reproduzir.

---

## 8. DESCOBERTA AUTOMÁTICA DE CONTEXTOS

Ao abrir uma UI que já utiliza condições, quero que o Studio tente identificá-las.

Exemplo:

```
Condições encontradas

#title_text contém "pokedex"
  → pokedex_panel

#title_text contém "storage"
  → storage_panel

#show_special_ui = true
  → special_background
```

Os valores são ilustrativos.

### O Studio deve analisar

- `bindings`.
- `binding_type`.
- `source_property_name`.
- `target_property_name`.
- `source_control_name`.
- Variáveis.
- Expressions.
- Factories.
- Collections.
- Controles ancestrais.
- Visibility conditions.

Depois apresentar uma representação visual compreensível.

Não modificar automaticamente expressões avançadas que não conseguiu interpretar.

Mostrar sua expressão original com opção de edição JSON.

---

## 9. VISUALIZADOR DE DEPENDÊNCIAS

Quero visualizar:

**Fonte → Binding → Condição → Controle afetado**

Exemplo:

```
Action Form Title
       ↓
    #title_text
       ↓
Contém "Pokedex"
       ↓
    #visible
       ↓
  Pokedex Panel
```

Permitir clicar em cada etapa e navegar até:

- Arquivo.
- Namespace.
- Definição.
- Controle.
- Binding.
- Variável.
- Regra correspondente.

Mostrar também quais variantes dependem de um mesmo valor.

---

## 10. TESTAR CONTEXTOS PELO PREVIEW

No preview, adicionar:

**Simulação de Contextos**

Mostrar as fontes de dados identificadas e seus valores atuais.

Exemplo:

```
Fonte: Action Form Title

Valor atual:
"Pokedex"

[Editar valor]

Contexto ativo:
Pokedex

Bindings resolvidos:
4

Controles visíveis:
18
```

Os números devem ser calculados.

Quando o usuário alterar o título ou outro valor simulado:

- Reavaliar as condições.
- Atualizar os controles afetados.
- Preservar a instância dinâmica.
- Atualizar a hierarquia efetiva.
- Atualizar o Inspector.
- Preservar os arquivos originais até que o usuário edite uma propriedade real.

O preview deve permitir testar cada variante sem modificar o BP ou abrir o Minecraft a cada teste.

---

## 11. ANÁLISE CONJUNTA COM BEHAVIOR PACK

Se o add-on possuir BP, o Studio deve tentar descobrir quais dados ele fornece ao RP.

Investigar:

- ActionFormData.
- Títulos de formulários.
- Botões e textos.
- Textos de HUD.
- Comandos.
- Scripts.
- Strings montadas dinamicamente.
- Tags e estados usados indiretamente em mecanismos de UI.

Criar cenários com base em valores comprovadamente encontrados.

Se o BP produzir nomes ou títulos dinamicamente, extrair os padrões possíveis quando a análise permitir.

Não executar automaticamente scripts arbitrários de terceiros.

Não prometer detectar todo valor possível por análise estática.

---

## 12. NÃO CONFUNDIR CONTEXTO COM ABERTURA DE SCREEN

O objetivo principal é alterar a composição visual **dentro de uma tela já aberta**.

Por exemplo:

- Um Action Form abre.
- Seu título é analisado.
- A variante apropriada aparece.

Isso não significa que JSON UI pode abrir qualquer outra Screen arbitrariamente.

Diferenciar:

**Trocar conteúdo visual da tela atual**

de

**Solicitar ao Minecraft que abra outra tela**

A segunda operação só deve ser oferecida se houver mecanismo válido no contexto ou integração externa identificada.

Nunca simular uma navegação impossível e exportá-la como se fosse compatível.

---

## 13. PRESETS DE CONTEXTOS

Adicionar presets:

- Action Form por título.
- Modal Form por título.
- Visibilidade por binding.
- Visibilidade por variável.
- Painel por estado de checkbox.
- Painel por estado de toggle.
- HUD por texto recebido.
- Variante por valor numérico.
- Variante por propriedade booleana.
- Composição condicionada por dados de coleção.
- Contexto padrão com fallback.

Para Furnace, Inventory, Anvil e outras telas, oferecer presets somente com fontes de dados realmente disponíveis ou claramente configuráveis.

Cada preset deve:

1. Gerar estrutura válida.
2. Declarar dependências.
3. Evitar conflitos.
4. Preservar bindings.
5. Validar contexto.
6. Salvar corretamente.
7. Exportar corretamente.

Não esquecer os presets anteriores, incluindo close button, tooltip, scroll view, botão, input e controles compostos.

---

## 14. PERFORMANCE

O sistema deve utilizar o índice de definições e o grafo de dependências já existente.

Não reavaliar todas as interfaces a cada alteração de binding.

Implementar atualização localizada.

Evitar:

- Tremor.
- Flicker.
- Alteração de layout por frame sem mudança real.
- Recriação infinita de controles.
- Acúmulo de listeners.
- Recarregamento de texturas.
- Perda de seleção.
- Falhas de Undo/Redo.

Quando uma condição mudar, atualizar somente os componentes afetados.

---

## 15. TESTES OBRIGATÓRIOS

### Action Forms

Criar três variantes por título e um contexto padrão.

Confirmar que somente a variante esperada aparece.

### PokéCraft e add-ons fornecidos

Descobrir títulos, conditions e bindings reais.

Reproduzir seus comportamentos no preview usando dados extraídos dos arquivos.

### Furnace

Investigar se o nome do contêiner pode ser usado.

Se possível, implementar e testar a condição.

Se não, registrar a limitação específica e testar outra fonte real de dados.

### Inventory

Criar duas variantes contextuais válidas.

Editar apenas uma delas e confirmar que a outra não foi alterada.

### Anvil

Testar valores de bindings disponíveis e alterações visuais condicionais.

### HUD

Criar cenário com dados simulados para verificar visibilidade condicional.

### Factories

Confirmar que controles dinâmicos continuam funcionando e que as regras não destroem seus templates.

### Exportação

Para todos os exemplos:

- Salvar.
- Reabrir.
- Exportar.
- Validar JSON.
- Verificar dependências.
- Testar no Minecraft quando disponível.

Não declarar que o comportamento funciona no jogo apenas porque funcionou no preview.

---

## 16. INTEGRAR À VERSÃO 0.8 BETA

Atualize a matriz de requisitos existente.

Não apague IDs anteriores.

Crie IDs novos para este módulo.

Atualize:

- `V0.8_PROGRESS.md`
- `V0.8_TEST_RESULTS.md`
- `V0.8_BLOCKERS.md`
- `V0.8_HANDOFF.md`

Não encerre a execução apenas por atualizar a documentação.

Continue implementando as tarefas pendentes.

Não gere o executável final antes de concluir e validar os requisitos implementáveis da matriz completa.

---

## 17. EXPLICAÇÃO FINAL PARA O USUÁRIO

Depois de implementar, explique em português brasileiro:

1. Como criar um contexto condicionado pelo título de Action Form.
2. Como criar duas variantes da mesma UI.
3. Como utilizar um binding para controlar visibilidade.
4. Como localizar os bindings disponíveis numa Screen.
5. Como editar somente uma variante.
6. Como configurar o contexto padrão.
7. Como usar dados enviados pelo BP.
8. Como testar as condições no preview.
9. Como exportar o resultado.
10. Quais condições realmente funcionam no Minecraft.

Inclua um exemplo prático com Action Forms e outro com Furnace ou com a fonte alternativa comprovadamente disponível.

## REGRA FINAL

**QUERO UM SISTEMA VISUAL UNIVERSAL DE CONTEXTOS BASEADOS EM BINDINGS.**

Não quero regras fixas para apenas PokéCraft, Furnace ou Inventory.

Quero selecionar qualquer controle ou Screen, descobrir os dados disponíveis, configurar condições, criar variantes visuais, testar os estados e exportar o comportamento válido.

O Studio deve resolver essas relações a partir da estrutura real da JSON UI e permitir trabalhar com packs desconhecidos.

**Implemente o motor geral, teste com os add-ons reais, preserve as funcionalidades anteriores e continue até concluir a matriz da versão 0.8 Beta.**

Minha sugestão para a interface: além do Gerenciador de Contextos, cada controle poderia ter uma seção no Inspector chamada “Quando mostrar este elemento?”. Você clicaria em + Condição, escolheria um binding e configuraria a regra, sem precisar abrir o editor JSON.

E o mais interessante: quando você abrisse um Action Form do PokéCraft, o Studio poderia detectar as condições já existentes e transformá-las em contextos editáveis automaticamente, mantendo as expressões originais quando forem complexas demais para uma edição visual segura.