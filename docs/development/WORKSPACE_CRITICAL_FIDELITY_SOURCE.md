# CODEX — BEDROCK UI STUDIO 0.8 BETA: CORREÇÕES CRÍTICAS DE FIDELIDADE, HIERARQUIA, LAYERS, AÇÕES, ANIMAÇÕES E UX

## MISSÃO

Continue exatamente do ponto atual do Bedrock UI Studio.

Esta tarefa complementa a reformulação P0 do workspace e a otimização do In Game. **Não abandone nem reinicie essas tarefas.**

Acrescente os novos requisitos ao `V0.8_REQUIREMENTS`, atualize o handoff e implemente as correções.

**PRIORIDADES IMEDIATAS:**

1. Corrigir a divergência grave entre controles desenhados e Minecraft real.
2. Corrigir seleção de pais e hierarquia.
3. Fazer os controles de layer modificarem o JSON corretamente.
4. Criar um editor visual funcional de ações para botões e controles interativos.
5. Corrigir a entrada e a saída do modo de edição de animações.
6. Criar miniaturas automáticas para as interfaces recentes.
7. Integrar Contextos aos controles do preview.
8. Corrigir itens, ícones, traduções e interações do simulador.
9. Concluir a limpeza visual e responsividade do workspace.
10. Continuar toda a matriz restante da versão 0.8 Beta.

Não gere a release 0.8 antes da validação dos requisitos implementáveis.

---

## 1. CORRIGIR URGENTEMENTE O RESULTADO NO MINECRAFT

As capturas demonstram um problema grave.

Ao usar a ferramenta de desenhar um botão ou outro controle, ele pode parecer correto no Studio, mas, ao abrir a UI no Minecraft, aparece:

- Fora do inventário.
- No canto superior da tela.
- Com tamanho exagerado.
- Sobreposto ao jogo.
- Longe do elemento pai.
- Com anchors incorretos.
- Sem respeitar o contexto original.

**Não quero nenhuma ferramenta de desenho que só funcione no preview.**

### Diagnóstico obrigatório

Investigue o pipeline inteiro:

```text
Mouse no preview
    ↓
Coordenadas da viewport
    ↓
Zoom e pan
    ↓
Elemento pai selecionado
    ↓
Coordenadas locais do pai
    ↓
Size, offset e anchors
    ↓
JSON real
    ↓
Minecraft
```

Verifique se o Studio está confundindo:

- Pixels físicos da janela.
- Resolução lógica da GUI.
- Zoom do editor.
- Resolução personalizada.
- Resolução In Game.
- Coordenadas absolutas.
- Coordenadas relativas.
- Anchors de origem e destino.
- Tamanho do pai.
- Tamanho do filho.
- Transformações herdadas.
- Layouts Grid e Stack Panel.
- Áreas com clipping.

### Regra fundamental

O zoom do editor não pode alterar o tamanho exportado do elemento.

A posição desenhada deve ser transformada corretamente para o sistema de coordenadas local do pai.

Se um controle for criado dentro de um painel, sua posição deve permanecer relativa a esse painel no Minecraft.

Se for criado na raiz de uma Screen, a ferramenta deve considerar a geometria real da Screen.

Não assuma que o centro da janela Electron é o centro lógico da interface do jogo.

### Solução esperada

Centralize a lógica geométrica em um motor compartilhado de transformações.

O preview, as ferramentas de desenho, os handles, o snapping e a exportação devem concordar sobre a mesma geometria efetiva.

Não implemente offsets compensatórios exclusivos para Inventory ou para uma resolução.

### Teste obrigatório

1. Abra Inventory.
2. Selecione um painel interno.
3. Desenhe um botão dentro dele.
4. Salve.
5. Exporte.
6. Abra no Minecraft.
7. Compare tamanho, posição e alinhamento.
8. Repita com imagem, label, input e painel.
9. Repita com zoom diferente.
10. Repita em Desktop e Pocket.

Se o controle exportado aparecer fora do local correto, o requisito continua bloqueado.

---

## 2. SELECIONAR O ELEMENTO PAI FACILMENTE

Na captura do código há uma estrutura semelhante a:

```json
{
  "help_button_panel": {
    "type": "panel",
    "size": ["100%","100%"],
    "controls": [
      {
        "help_button@common.help_button": {
          "layer": 5,
          "$focus_override_up": "FOCUS_OVERRIDE_UP",
          "$button_tts_header": "accessibility..."
        }
      }
    ]
  }
}
```

Atualmente, nem sempre é fácil selecionar o `help_button_panel`, especialmente se o painel não renderiza uma imagem própria.

**Quero selecionar tanto o filho quanto seu pai, mesmo que o pai seja invisível.**

### Adicionar navegação de ancestrais

Quando um controle estiver selecionado, mostrar um breadcrumb compacto:

`Screen › help_button_panel › help_button`

Cada parte deve ser clicável.

### Atalhos

Implementar:

- `Esc`: sair do nível de edição interna.
- `Alt + ↑`: selecionar pai.
- `Alt + ↓`: voltar ao filho anterior quando possível.
- Duplo clique: entrar na edição interna do controle composto.
- Menu direito: Selecionar pai.
- Menu direito: Selecionar filho.
- Menu direito: Mostrar na Hierarquia.

Se algum atalho conflitar com o Electron ou Monaco, permita remapeamento, preservando uma alternativa acessível.

### Seleção de elementos invisíveis

Painéis e outros pais sem aparência própria devem ser selecionáveis:

- Pela Hierarquia.
- Pelo breadcrumb.
- Por menu contextual.
- Por comando de navegação de ancestrais.

Quando selecionados, mostrar seu bounding box geométrico.

Não exigir que o pai tenha imagem ou cor para ser editável.

### Screen

A Screen deve continuar sendo um contexto de edição, e não capturar indiscriminadamente os cliques normais.

Permitir selecionar sua raiz explicitamente pela Hierarquia.

---

## 3. BOTÕES DE LAYER PRECISAM FUNCIONAR

Os controles para aumentar e diminuir layer não estão modificando corretamente o elemento selecionado.

Corrija a ligação entre UI, documento e preview.

### Funcionalidades

Permitir:

- Aumentar layer.
- Diminuir layer.
- Digitar valor.
- Arrastar numericamente.
- Restaurar valor herdado.
- Editar valor na origem.
- Ver layer efetivo.

### Comportamento esperado

Ao clicar em aumentar layer:

1. Identificar o controle realmente selecionado.
2. Verificar a origem da propriedade.
3. Aplicar alteração no escopo de edição escolhido.
4. Modificar o documento correto.
5. Atualizar o preview.
6. Atualizar o Inspector.
7. Marcar arquivo como modificado.
8. Registrar Undo/Redo.

**Não basta mudar a ordem visual do DOM do editor.**

Diferencie alteração da propriedade `layer` de reordenação estrutural dentro de `controls`.

Teste com elementos locais, herdados, templates e instâncias editáveis.

---

## 4. EDITOR VISUAL DE FUNÇÕES PARA BOTÕES

Quero selecionar um botão e configurar suas ações sem escrever todo o JSON manualmente.

Adicionar no Inspector:

**Interações → Adicionar ação**

E também no menu de botão direito:

**Configurar ações do botão**

### Interface

Criar um pequeno editor visual:

```text
Quando:
[ Botão pressionado ]

Executar:
[ Iniciar animação ]

Destino:
[ painel_de_exemplo ]

Animação:
[ anim_offset ]

[+ Adicionar ação]
```

### Ações desejadas

Investigue como disponibilizar:

- Tocar animação.
- Iniciar animação em outro controle.
- Alterar visibilidade.
- Trocar estado visual.
- Modificar alpha.
- Modificar cor.
- Alterar offset por animação.
- Alterar size por animação.
- Alternar imagem ou textura.
- Controlar painel dependente de toggle.
- Ativar binding compatível.
- Acionar button mapping existente.
- Fechar ou voltar, quando houver ID de botão válido.
- Outros comportamentos comprovadamente suportados.

### Compatibilidade com Bedrock

Use como referência:

https://wiki.bedrock.dev/json-ui/buttons-and-toggles

https://wiki.bedrock.dev/json-ui/json-ui-documentation

O exemplo de botão tocando animação por `$pressed_button_name` e `play_event` deve ser implementado e testado.

Mas não invente um sistema de eventos JavaScript dentro do JSON UI exportado.

Se determinada ação exigir bindings, estados, templates ou animações, gere automaticamente a composição válida.

Se depender do runtime ou do Behavior Pack, explique e configure as dependências disponíveis.

Se só funcionar no Studio, identifique como simulação — não como funcionalidade pronta do Minecraft.

### Editor de conexões

Permitir selecionar visualmente o destino de uma ação no preview ou na Hierarquia.

Exemplo:

**Botão A → Pressionado → Tocar animação de offset no Painel B**

Gerar o JSON adequado e todas as referências necessárias.

### Presets de ações

Adicionar presets funcionais:

- Botão → Tocar animação.
- Toggle → Mostrar/ocultar painel.
- Checkbox → Alternar estado visual.
- Botão → Fechar tela, se válido.
- Botão → Reproduzir transição.
- Estado de binding → Alterar visibilidade.

Testar com mais de uma Screen, não apenas com o exemplo criado.

---

## 5. SAÍDA CLARA DO MODO DE EDIÇÃO DE ANIMAÇÕES

Atualmente entrar em edição de animação é mais fácil do que sair dela.

Isso é uma falha de navegação do workspace.

### Solução

Quando estiver editando uma animação, mostrar claramente:

**Modo: Editando animação**

Oferecer:

- `Concluir edição`.
- `Voltar ao editor visual`.
- `Esc` para sair de operações internas.
- Alternância pelas abas principais.

O botão **Concluir edição** deve estar sempre visível na região de navegação do workspace.

Não depender de um botão escondido embaixo da timeline.

### Preservar estado

Ao sair:

- Preservar keyframes.
- Preservar alterações.
- Preservar seleção.
- Preservar Undo/Redo.
- Parar ou restaurar playback conforme comportamento configurado.
- Voltar à edição de layout base.
- Não deixar auto-key ligado acidentalmente no editor normal.

### Distinção visual

O usuário deve saber se está editando:

- Layout base.
- Animação.
- Keyframe.
- Simulação In Game.

Não modificar a geometria base quando a intenção é editar um keyframe.

---

## 6. MINIATURAS AUTOMÁTICAS PARA INTERFACES RECENTES

Quero que a Home Screen mostre previews reais das UIs abertas recentemente.

Atualmente os cartões exibem um ícone genérico e podem apresentar contraste incorreto.

### Captura de miniatura

Gerar thumbnail:

- Ao salvar uma UI.
- Ao exportar uma UI.
- Periodicamente enquanto uma UI estiver aberta e visível, com intervalo-alvo de 30 segundos.

Capturar **somente a área do preview da UI**, e não a área de trabalho inteira, outras janelas, dados pessoais ou todo o Electron.

### Performance

A captura não pode:

- Bloquear o editor.
- Congelar o In Game.
- Reconstruir a UI.
- Provocar recompilação do JSON.
- Consumir CPU continuamente.

Executar de forma assíncrona e com limitação de frequência.

Não gerar outra imagem se a interface e o conteúdo visual não mudaram.

Evitar múltiplas capturas simultâneas.

### Armazenamento

Salvar miniaturas em cache próprio do aplicativo, por projeto/documento e contexto relevante.

Utilizar formato comprimido e dimensões reduzidas.

Limitar quantidade e tamanho do cache.

Remover entradas obsoletas de maneira segura.

### Home Screen

Cada cartão recente deve mostrar:

- Miniatura.
- Nome.
- Tipo.
- Caminho abreviado.
- Última abertura.
- Estado de disponibilidade.

Se não houver thumbnail, mostrar ícone padrão.

### Correção de contraste

Nos prints, ao passar o mouse sobre um cartão recente, o texto fica quase invisível porque o fundo fica claro e o texto não acompanha.

Corrija o tema dos cartões:

- Normal.
- Hover.
- Selecionado.
- Focado.
- Indisponível.

Garanta contraste suficiente nos temas claro e escuro.

---

## 7. CONTEXTOS JUNTO AOS CONTROLES DO PREVIEW

A ferramenta de Contextos não deve ficar escondida entre barras e menus extensos.

Na barra compacta de ícones do preview, perto do In Game, adicionar:

**Contextos**

Ao clicar, abrir um painel contextual.

Esse painel deve mostrar:

- Contextos detectados.
- Cenários.
- Valores de bindings.
- Variantes.
- Dados externos.
- Contextos de Action Form.
- Inventory.
- Furnace.
- Anvil.
- HUD.
- Outros contextos realmente disponíveis.

Permitir alternar contextos sem sair do workspace.

### Integração

O painel Contextos deve compartilhar estado com o In Game.

Se o usuário simular uma bossbar, ela deve ser refletida no preview da HUD.

Se o usuário alternar para Crafting Table, o editor deve resolver a composição correspondente.

Não criar dois sistemas separados de cenário com estados divergentes.

---

## 8. INVENTÁRIO DE TESTE COM ÍCONES, LANG E ITENS DE ADD-ONS

Quero que o simulador de inventário seja visual e útil.

Não apenas uma lista de IDs técnicos.

### Biblioteca de itens

Mostrar para cada item disponível:

- Ícone.
- Nome traduzido.
- Identificador.
- Origem vanilla ou add-on.
- Quantidade padrão ou configurável.

### Localização

Resolver nomes usando:

- Arquivos `.lang`.
- Recursos importados.
- Idioma ativo.
- Definições de itens.
- Fallback legível quando não houver tradução.

Não apresentar um nome traduzido inventado.

### Recursos de add-ons

Quando o usuário importar um Resource Pack e/ou Behavior Pack:

- Localizar definições de itens compatíveis.
- Resolver identificadores.
- Resolver texturas de itens.
- Relacionar atlas e recursos.
- Utilizar `.lang` correspondente.
- Mostrar os itens encontrados no simulador.

Não assumir que todo item possuirá ícone resolvível.

Mostrar placeholders apropriados quando não houver imagem.

### Arrastar itens

Permitir arrastar um item do painel até um slot do preview.

Atualizar somente o cenário de simulação, por padrão.

Manter os bindings reais do slot intactos.

### Tooltip

Ao passar o mouse sobre um slot com item:

- Mostrar nome.
- Quantidade quando aplicável.
- Informações disponíveis.
- Estilo visual compatível com os recursos.
- Estado de hover.

Reutilizar as regras e estruturas de hover já existentes, quando adequadas.

Não inventar propriedades do jogo para preencher informações não disponíveis.

---

## 9. REVISAR TODAS AS ÁREAS NÃO RESPONSIVAS

Os prints mostram barras extensas com controles quebrando em linhas irregulares.

Corrigir o layout utilizando componentes consistentes.

### Exemplos

- Resolução e zoom.
- Idioma.
- Viewport.
- Perfil.
- Qualidade.
- Ferramentas de animação.
- Simulação.
- Botões de restauração.

### Organização

Agrupar ferramentas em:

**Viewport**
- Resolução.
- Zoom.
- Escala.
- Qualidade.

**Simulação**
- In Game.
- Contextos.
- Dados de teste.

**Animações**
- Play/Pause.
- Tempo.
- Auto-key.

**Ferramentas**
- Alinhamento.
- Snap.
- Seleção.

Mostrar controles em barras compactas ou popovers.

Não manter opções avançadas permanentemente visíveis.

### Responsividade

Testar janelas:

- Maximizadas.
- Médias.
- Pequenas.
- Com painéis recolhidos.
- Com painel de Inspector aberto.
- Com timeline aberta.

Não permitir que botões importantes sejam cortados ou fiquem sobrepostos.

---

## 10. CONTINUAR A REFORMULAÇÃO P0 DO WORKSPACE

A tarefa anterior de reorganização completa continua prioritária.

Preservar a direção visual inspirada em:

- Blockbench.
- Photoshop.
- Minecraft Ore UI.

Mas sem copiar recursos proprietários.

Manter:

- Barra de menus clara.
- Ferramentas agrupadas.
- Ícones com hover.
- Preview central.
- Inspector à direita.
- Hierarquia e recursos à esquerda.
- Timeline inferior.
- Home Screen com recentes.
- Janelas móveis quando apropriadas.
- Menus de contexto.
- Workspaces configuráveis.

O aplicativo deve parecer um editor visual coeso.

Não apenas reunir funcionalidades em uma única tela.

---

## 11. TESTES DE REGRESSÃO OBRIGATÓRIOS

### Teste A — Pai de help_button

Abra uma definição com:

`help_button_panel` → `help_button@common.help_button`

Selecione o filho e use Selecionar Pai.

Confirme que o painel pai é selecionado mesmo sem imagem própria.

### Teste B — Layer

Selecione um controle.

Aumente e diminua layer.

Confirme alteração real no JSON e no preview.

Faça Undo/Redo.

### Teste C — Botão tocando animação

Crie um botão.

Vincule-o a uma animação de outro controle.

Simule o clique.

Salve, exporte e teste no jogo quando possível.

### Teste D — Encerrar animações

Entre em edição de keyframes.

Crie um keyframe.

Clique em Concluir edição.

Confirme retorno correto ao modo de layout.

### Teste E — Recente com miniatura

Abra uma UI, altere sua aparência e salve.

Volte à Home Screen.

Confirme que o cartão mostra a miniatura correspondente.

Teste atualização periódica sem mudança visual e verifique que não produz capturas redundantes.

### Teste F — Contextos no preview

Abra HUD.

Abra Contextos pelo ícone próximo do In Game.

Alterne cenários e confirme atualização.

### Teste G — Itens

Carregue recursos vanilla e um add-on com itens.

Confirme nomes, ícones e drag-and-drop nos slots.

### Teste H — Responsividade

Redimensione o aplicativo com todos os painéis.

Verifique que ferramentas permanecem acessíveis sem sobreposição.

### Teste I — Desenho e Minecraft real

Crie controles por arraste dentro de um painel de Inventory.

Salve e exporte.

Abra no Minecraft.

Compare posição, tamanho, ancoragem e comportamento.

**Se esse último teste falhar, a ferramenta de desenho visual não deve ser considerada validada.**

---

## 12. MATRIZ V0.8 E CONTINUIDADE

Acrescente estes requisitos ao `V0.8_REQUIREMENTS`.

Preserve os IDs anteriores.

Atualize:

- `V0.8_PROGRESS.md`
- `V0.8_TEST_RESULTS.md`
- `V0.8_BLOCKERS.md`
- `V0.8_HANDOFF.md`

Classifique como bloqueadores prioritários:

1. Controles desenhados exportados em posição incorreta.
2. Tremor e lag do In Game.
3. Falhas de seleção hierárquica.
4. Alterações de layer que não chegam ao documento.
5. Workspace de animações com saída confusa.

Não encerre a execução apenas após registrar os requisitos.

Implemente e teste.

Quando a sessão alcançar seu limite técnico, preserve o estado e registre exatamente a próxima ação no handoff.

---

## 13. ENTREGA

Ao finalizar esta etapa, apresente:

1. Causa raiz do erro de exportação dos controles desenhados.
2. Resultado real da comparação com Minecraft.
3. Como selecionar elementos pais.
4. Como editar layers.
5. Como configurar ações de botões.
6. Como sair do modo de edição de animações.
7. Como funcionam as miniaturas de recentes.
8. Como acessar Contextos no preview.
9. Como utilizar itens de add-ons no simulador.
10. Resultados dos testes e métricas de desempenho.
11. Arquivos modificados.
12. Pendências comprovadas.

Depois continue o restante da matriz da versão 0.8 Beta.

Não anuncie a release final enquanto os bloqueadores e requisitos implementáveis permanecerem pendentes.

## REGRA FINAL ABSOLUTA

**O BEDROCK UI STUDIO PRECISA SER UM EDITOR DE JSON UI REAL, NÃO SOMENTE UM SIMULADOR VISUAL.**

Quando eu desenho um botão dentro de um painel, quero que ele apareça dentro desse painel no Minecraft.

Quando seleciono uma propriedade layer, quero que o JSON real seja modificado.

Quando escolho um pai, quero conseguir navegar pela hierarquia inteira.

Quando configuro uma ação de botão, quero saber exatamente qual mecanismo nativo será utilizado.

Quando termino uma animação, quero voltar ao editor normal sem dificuldade.

Quando volto à Home Screen, quero reconhecer minhas interfaces pelas miniaturas.

**Corrija esses comportamentos, preserve a compatibilidade, conclua a reformulação do workspace e continue até finalizar a versão 0.8 Beta.**