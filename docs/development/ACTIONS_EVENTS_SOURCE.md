atualmente um dosprincipais focos e a biblioteca offline tem muito oq melhorar e muito oq corrigir e organizar...



Para a próxima build do Bedrock UI Studio, eu colocaria uma única prioridade principal: fazer os botões, toggles e outros controles interativos executarem ações reais, principalmente animações, e ensinar você a configurar tudo visualmente pelo aplicativo.

Conferi a documentação da Bedrock Wiki e há dois mecanismos muito úteis:

- Botão → animação: associar o `$pressed_button_name` do botão ao `play_event` de uma animação vinculada ao controle que deverá se mover, desaparecer ou mudar de aparência.&#x20;

  Bedrock Wiki

- Toggle → estado de outro controle: utilizar `#toggle_state` por meio de um `binding_type: "view"`, permitindo, por exemplo, mostrar ou ocultar um painel ao marcar e desmarcar.&#x20;

  Bedrock Wiki



O ponto que exige mais cuidado é tocar animações diferentes ao ativar e desativar um toggle. Isso precisa ser investigado e validado no Minecraft: observar um estado booleano não significa automaticamente que existe um evento de animação para cada transição.

Quero que o Codex implemente essa distinção corretamente, mas também crie uma experiência visual como esta:

Ações e eventos

Exemplo de interface

Controle selecionado

toggle_menu

Quando acontecer

Ao ativar

Ao desativar

Ação desejadaReproduzir animação

Destino: painel_menu

Configuração desejada

Ao ativar → reproduzir animação

O Studio deve indicar se essa ligação é nativa, condicional ou apenas simulada.

# CODEX — PRÓXIMA BUILD DO BEDROCK UI STUDIO: EDITOR VISUAL COMPLETO DE AÇÕES, BOTÕES, TOGGLES E ANIMAÇÕES

## MISSÃO PRINCIPAL

Continue o desenvolvimento do Bedrock UI Studio exatamente do estado atual do repositório, preservando todas as alterações e funcionalidades existentes.

**A PRIORIDADE MÁXIMA DA PRÓXIMA BUILD DE DESENVOLVIMENTO SERÁ FAZER AS INTERAÇÕES DOS CONTROLES FUNCIONAREM DE VERDADE NO MINECRAFT.**

Principalmente:

1. Clicar em um botão e executar uma animação.
2. Ativar um toggle e executar uma ação.
3. Desativar um toggle e executar outra ação.
4. Mostrar ou ocultar controles por bindings.
5. Associar animações a outros elementos da UI.
6. Configurar essas relações visualmente.
7. Salvar e exportar o JSON correto.
8. Testar no Minecraft.
9. **ENSINAR AO USUÁRIO COMO FAZER TUDO PELO APLICATIVO.**

Essa prioridade substitui temporariamente a ordem de implementação dos demais módulos da versão 0.8 Beta.

Registre:

**P0 — Editor de Ações e Eventos + Integração com Animações + Tutorial Prático**

Mantenha essa prioridade até que os critérios deste módulo sejam cumpridos.

Não descarte os outros requisitos da matriz.

Não gere a release final 0.8 Beta antes da auditoria completa prevista. Builds internos de teste são permitidos.

---

## 1. ANALISAR O SISTEMA ATUAL ANTES DE MODIFICAR

Inspecione:

- `src/interaction.js`
- `src/animations.js`
- `src/reactive.js`
- `src/actions.js`, se existir.
- Motor de bindings.
- Motor de templates.
- Editor visual.
- Inspector.
- Editor de animações.
- Sistema de presets.
- Gerador de JSON.
- Simulação In Game.
- Testes existentes.

Verifique os caminhos reais antes de trabalhar.

Leia o `V0.8_HANDOFF.md` e reutilize implementações funcionais.

**Não crie um segundo motor de interações se já existir um.**

O Editor de Ações deve utilizar os mesmos resolvedores e mecanismos existentes.

---

## 2. UTILIZAR A DOCUMENTAÇÃO REAL

Referências prioritárias:

[https://wiki.bedrock.dev/json-ui/buttons-and-toggles](https://wiki.bedrock.dev/json-ui/buttons-and-toggles)

[https://wiki.bedrock.dev/json-ui/json-ui-documentation](https://wiki.bedrock.dev/json-ui/json-ui-documentation)

[https://wiki.bedrock.dev/json-ui/json-ui-intro](https://wiki.bedrock.dev/json-ui/json-ui-intro)

Compare também com os Bedrock Samples correspondentes à versão do jogo selecionada.

### Recursos a investigar

- `$pressed_button_name`
- `button_mappings`
- `play_event`
- `anims`
- `start_event`
- `end_event`
- `reset_event`
- `next`
- `bindings`
- `binding_type: "view"`
- `#toggle_state`
- `#visible`
- `toggle_name`
- `$toggle_view_binding_name`
- Estados de button/toggle.
- Animações `offset`, `size`, `alpha`, `color`, `uv` e outras suportadas.

Não trate propriedades de Script API/DDUI como propriedades de JSON UI clássico.

---

## 3. PRIMEIRO EXEMPLO FUNCIONAL — BOTÃO TOCANDO ANIMAÇÃO

**Esse é o teste principal e obrigatório.**

Crie uma UI de teste contendo:

- Um botão chamado `botao_abrir`.
- Um painel chamado `painel_menu`.
- Uma animação chamada `anim_abrir`.

### Comportamento esperado

Ao clicar em `botao_abrir`, o `painel_menu` executa a animação `anim_abrir`.

Exemplo técnico conceitual baseado na documentação:
```json
{
  "namespace": "studio_actions_test",

  "anim_abrir": {
    "anim_type": "offset",
    "duration": 0.4,
    "easing": "out_quad",
    "from": [-100, 0],
    "to": [0, 0],
    "play_event": "button.studio_abrir"
  },

  "botao_abrir@common_buttons.light_text_button": {
    "$button_text": "Abrir menu",
    "$pressed_button_name": "button.studio_abrir",
    "size": [100, 24]
  },

  "painel_menu": {
    "type": "panel",
    "size": [120, 80],
    "anims": ["@studio_actions_test.anim_abrir"]
  }
}
```

Esse fragmento é uma referência para o mecanismo, não um documento completo que substitui os controles de uma Screen.

### Implementação obrigatória

O Studio deve:

1. Criar ou localizar o botão.
2. Criar ou localizar a animação.
3. Gerar um ID de evento coerente.
4. Associar o ID ao botão.
5. Associar o evento à animação.
6. Vincular a animação ao painel correto.
7. Resolver dependências de templates.
8. Preservar nomes e namespaces.
9. Simular o clique.
10. Reproduzir a animação no controle de destino.
11. Salvar.
12. Exportar.
13. Validar o funcionamento real.

### Importante

Não adicionar automaticamente:

`"play_event": "screen.enter"`

Já houve situações em que essa propriedade impediu as animações de funcionar no projeto.

Somente inserir `play_event` quando existir um evento intencional e compatível.

---

## 4. SEGUNDO EXEMPLO — TOGGLE MOSTRANDO E OCULTANDO PAINEL

Crie:

- Toggle `toggle_menu`.
- Painel `painel_extra`.

### Comportamento

Toggle desligado → painel oculto.

Toggle ligado → painel visível.

Toggle desligado novamente → painel oculto.

Utilize o mecanismo comprovado de estado do toggle e binding de visualização.

### O Studio deve gerar automaticamente

- Nome válido do toggle.
- Nome de binding de visualização.
- Referência à propriedade `#toggle_state`.
- Binding correspondente no painel.
- Destino `#visible`.
- Dependências necessárias.

### Testes

- Ativar.
- Desativar.
- Reativar.
- Alterar foco.
- Salvar.
- Reabrir.
- Exportar.
- Abrir no Minecraft.

Não manter apenas uma variável booleana simulada que desaparece após salvar.

---

## 5. TERCEIRO EXEMPLO — ANIMAÇÃO AO ATIVAR E DESATIVAR TOGGLE

**ESSE É O COMPORTAMENTO QUE MAIS QUERO APRENDER.**

Quero uma interface com:

- Toggle `toggle_menu`.
- Painel `painel_menu`.
- Animação `abrir_menu`.
- Animação `fechar_menu`.

### Comportamento desejado

Ao ativar o toggle:

**Reproduzir `abrir_menu`.**

Ao desativar:

**Reproduzir `fechar_menu`.**

### Investigação obrigatória

Não assuma que um toggle emite automaticamente dois eventos `play_event`.

Descubra se é possível realizar a transição utilizando mecanismos JSON UI válidos, como:

- Estado do toggle.
- Bindings.
- Composição de controles.
- Eventos compatíveis.
- Animações.
- Transições condicionais.
- Estruturas alternativas documentadas.

### Se for possível

Implemente o fluxo visual completo, gere o JSON e teste as duas transições no Minecraft.

### Se não for possível diretamente

Explique a limitação real.

Ofereça a alternativa mais próxima que funcione no jogo.

Por exemplo:

- Toggle controlando visibilidade via binding.
- Estados visuais diferentes.
- Dois controles com eventos comprovados.
- Integração com um Behavior Pack quando o comportamento exigir dados externos.

**Não considere uma simulação de ativar/desativar como prova de que o Minecraft executará duas animações diferentes.**

No Inspector, diferencie:

- Ação JSON UI validada.
- Ação dependente de contexto.
- Ação que exige BP/Script API.
- Apenas simulação.

---

## 6. CRIAR UM EDITOR VISUAL DE AÇÕES

Adicione no Inspector uma seção principal:

**Interações e ações**

Com um botão destacado:

**+ Adicionar ação**

O Editor de Ações deve ser intuitivo, sem exigir que o usuário conheça previamente `$pressed_button_name`, `play_event` ou `#toggle_state`.

### Fluxo visual

**Etapa 1 — Escolher controle**

Botão, toggle, checkbox, radio, input ou outro controle compatível.

**Etapa 2 — Escolher quando**

Eventos ou estados disponíveis, por exemplo:

- Ao clicar.
- Ao pressionar.
- Ao ativar toggle.
- Ao desativar toggle.
- Ao entrar em determinado estado.
- Ao atualizar um binding.
- Ao iniciar uma animação.
- Ao concluir uma animação.

Mostrar apenas opções tecnicamente compatíveis ou claramente classificadas como experimentais.

**Etapa 3 — Escolher a ação**

Exemplos:

- Reproduzir animação.
- Mostrar/ocultar controle.
- Alternar composição.
- Alterar estado visual.
- Controlar visibilidade por binding.
- Executar mecanismo de fechamento compatível.
- Aplicar animação de alpha.
- Aplicar animação de offset.
- Aplicar animação de size.
- Alterar cor por mecanismo compatível.
- Alternar imagens/texturas por composição válida.
- Outras ações que tenham implementação comprovada.

**Etapa 4 — Escolher destino**

Selecionar o controle que será afetado:

- Pela Hierarquia.
- Pelo preview.
- Por pesquisa.
- Por namespace/definição.

**Etapa 5 — Configurar parâmetros**

Escolher animação existente ou criar uma nova.

Configurar duração, easing, eventos e comportamento.

**Etapa 6 — Testar e aplicar**

Mostrar o que será alterado no JSON.

Permitir executar a prévia do resultado.

Salvar a conexão.

---

## 7. CONEXÕES VISUAIS ENTRE CONTROLES

Quero também um modo de visualizar relações.

Exemplo:
```less
[Botão: abrir]
       |
       | Ao clicar
       v
[Animação: menu_entrada]
       |
       | Aplicada em
       v
[Painel: menu]
```

Outro exemplo:
```csharp
[Toggle: opções]
       |
       | #toggle_state
       v
[Binding de visibilidade]
       |
       v
[Painel: configurações]
```

### Funcionalidades

- Selecionar origem.
- Selecionar destino.
- Adicionar vínculo.
- Editar vínculo.
- Remover vínculo.
- Encontrar onde está definido.
- Encontrar todos os usos.
- Mostrar o JSON gerado.
- Identificar vínculos inválidos.
- Detectar conflitos de IDs.
- Detectar animações sem destino.
- Detectar referências inexistentes.

Não criar uma propriedade de conexão exclusiva do Studio dentro do JSON exportado.

O grafo visual deve refletir as relações reais.

---

## 8. INTEGRAR AÇÕES AO EDITOR DE ANIMAÇÕES

Quero poder criar uma ação diretamente pela timeline.

### Exemplo

1. Seleciono um painel.
2. Entro em Animações.
3. Crio uma animação de offset.
4. Defino início e fim visualmente.
5. Escolho **Reproduzir por evento**.
6. Seleciono um botão existente.
7. O Studio cria o vínculo automaticamente.
8. Clico no botão na simulação.
9. A animação toca.

Também deve ser possível fazer o caminho inverso:

1. Seleciono um botão.
2. Abro Interações.
3. Escolho Reproduzir animação.
4. Seleciono o painel.
5. Clico em Nova animação.
6. O Studio abre o modo Animações com o destino correto.

### Preservar recursos existentes

- Auto-key.
- Playhead.
- Timeline.
- Keyframes.
- Loop.
- Easing.
- Estados finais.
- Pausar/reproduzir.
- Undo/Redo.
- Edição direta pelo preview.
- Saída clara do modo Animações.

Não modificar o layout base ao editar um keyframe.

---

## 9. VÁRIAS AÇÕES E CONFLITOS

Permitir configurar múltiplas ações para um mesmo controle quando o formato suportar a composição.

Por exemplo, ao clicar:

- Tocar uma animação de offset.
- Tocar uma animação de alpha.
- Exibir um grupo de controles quando o mecanismo permitir.

O Studio deve investigar:

- Eventos compartilhados.
- Prioridade.
- Encadeamento.
- Concorrência.
- Repetição.
- Reset.
- Conflitos em propriedades animadas.
- Estados finais.
- Ciclo de vida do controle.

Não prometer execução sequencial apenas porque duas ações aparecem em uma lista.

A sequência deve corresponder a uma composição real de animações ou eventos.

---

## 10. PRESETS DE AÇÕES — OBRIGATÓRIOS

Crie uma biblioteca de presets configuráveis:

**Botão → Tocar animação**

**Botão → Animar abertura de painel**

**Botão → Animar fechamento de painel**

**Toggle → Mostrar/ocultar painel**

**Toggle → Alternar composição visual**

**Toggle → Transições de entrada/saída**, quando comprovadamente compatíveis.

**Checkbox → Visibilidade por estado**, se suportado.

**Button → Fechar Screen**, quando existir evento válido.

**Button → Ação de contexto**, quando o jogo disponibilizar o ID correspondente.

Todos os presets devem mostrar:

- Compatibilidade.
- Dependências.
- Controles necessários.
- Arquivos afetados.
- Resultado esperado.
- Como editar.
- Como testar no jogo.

Não implementar presets meramente decorativos.

---

## 11. ENSINAR O USUÁRIO DENTRO DO APLICATIVO

**ESTA ETAPA É TÃO IMPORTANTE QUANTO A IMPLEMENTAÇÃO.**

Quero aprender a usar o recurso pelo Bedrock UI Studio.

Não quero apenas receber um relatório dizendo que foram criados arquivos e testes.

Crie no menu:

**Ajuda → Tutorial de Ações e Animações**

Com aulas guiadas e interativas.

### Aula 1 — Botão que executa animação

Ensine o usuário a:

1. Criar uma UI.
2. Desenhar um botão.
3. Criar um painel.
4. Selecionar o painel.
5. Criar uma animação.
6. Posicionar os keyframes.
7. Voltar ao editor.
8. Selecionar o botão.
9. Adicionar uma ação.
10. Escolher Reproduzir animação.
11. Selecionar o painel e a animação.
12. Testar no preview.
13. Salvar.
14. Exportar.
15. Testar no Minecraft.

### Aula 2 — Toggle mostrando painel

Ensine:

1. Criar um toggle.
2. Criar um painel.
3. Selecionar o toggle.
4. Configurar seu estado.
5. Criar binding visual de visibilidade.
6. Selecionar o painel como destino.
7. Testar ligado e desligado.
8. Exportar.

### Aula 3 — Ativar/desativar com animações

Explique como configurar:

- Animação de entrada.
- Animação de saída.
- Eventos e estados.
- Dependências.
- Limitações nativas.

Se a animação de saída por toggle não for suportada diretamente, ensine a alternativa compatível implementada.

### Aula 4 — Ações avançadas

Ensine:

- Múltiplas animações.
- Eventos.
- Bindings.
- Texturas/estados.
- Ações por contexto.
- Debug de ações.
- Referências.
- Presets.

### Experiência do tutorial

Utilize destaque nos controles reais da interface.

O tutorial deve:

- Acompanhar mudanças de tamanho da janela.
- Explicar o botão correto.
- Mostrar a ação esperada.
- Confirmar quando o usuário concluiu o passo.
- Permitir avançar.
- Permitir voltar.
- Permitir repetir.
- Permitir sair sem perder trabalho.

Executar os exercícios num projeto temporário seguro.

Não modificar os packs reais do usuário.

Adicionar acesso rápido:

**? Como configurar esta ação?**

Diretamente ao lado das opções do Inspector.

---

## 12. MOSTRAR EXEMPLOS PRONTOS QUE FUNCIONAM

Adicionar em:

**Ajuda → Exemplos de interações**

Exemplos abríveis:

- Botão movendo painel.
- Botão com fade-in.
- Botão com fade-out.
- Toggle mostrando imagem.
- Toggle ocultando painel.
- Dois estados visuais.
- Animação encadeada.
- Botão com hover.
- Botão de fechar funcional em contexto compatível.

Cada exemplo deve possuir:

- Preview.
- Código real.
- Explicação.
- Estrutura de controles.
- Dependências.
- Botão Testar.
- Botão Abrir no editor.
- Indicação de validação no Minecraft.

Se um exemplo tiver sido apenas testado no Studio, identifique-o como tal.

---

## 13. DEPURADOR DE EVENTOS

Quero saber por que um botão não está funcionando.

Adicionar:

**Ferramentas → Depurar interações**

Mostrar eventos e mudanças de estado em tempo real.

Exemplo:
```yaml
Clique detectado:
botao_abrir

ID acionado:
button.studio_abrir

Animações associadas:
anim_abrir

Destino:
painel_menu

Resultado:
Animação iniciada
```

Também indicar:

- Evento sem receptor.
- Animação inexistente.
- `play_event` incompatível.
- Nome de botão divergente.
- Binding sem origem.
- Variável não resolvida.
- Destino fora de escopo.
- Controle destruído/recriado.
- Evento disponível só no Studio.
- Dependência ausente.

### Diagnósticos úteis

Se o usuário configurar uma animação e ela não tocar, explicar a causa provável e oferecer uma correção válida.

Não produzir dezenas de avisos amarelos repetitivos para o mesmo problema.

---

## 14. TESTAR MOUSE, TECLADO E CONTROLE

Os botões devem funcionar com os mapeamentos de entrada efetivamente suportados.

Testar:

- Clique do mouse.
- Ativação com teclado.
- Foco.
- Pressed.
- Mouse hover.
- Controle/gamepad quando disponível.
- Toggle checked/unchecked.
- Acessibilidade.

Não assumir que um clique visual no Studio equivale automaticamente ao evento de botão produzido pelo Minecraft.

Validar `button_mappings` e escopos.

---

## 15. NÃO PERDER PERFORMANCE

O Editor de Ações não deve tornar o In Game mais pesado.

Preserve:

- Resolução incremental de bindings.
- Cache.
- Atualização localizada.
- Separação entre input e layout.
- Eventos sem listeners duplicados.
- Sem reconstrução completa por clique.
- Sem reparse completo por tecla.
- Sem ciclos infinitos de eventos.
- Sem tremor geométrico.

Medir desempenho com:

- Um botão.
- Dez botões.
- Vários toggles.
- Múltiplas animações.
- Action Form.
- HUD.
- UI com factory.

---

## 16. TESTES DE ACEITAÇÃO OBRIGATÓRIOS

### TESTE A — Botão inicia animação

Criar botão e painel.

Configurar ação visual.

Clicar.

Confirmar animação.

Salvar.

Exportar.

Testar no Minecraft quando disponível.

### TESTE B — Toggle ligado

Toggle desligado inicialmente.

Ativar.

Confirmar que o painel aparece.

### TESTE C — Toggle desligado

Desativar.

Confirmar que o painel desaparece.

### TESTE D — Duas animações por toggle

Investigar possibilidade nativa.

Se viável, implementar e validar entrada e saída.

Se inviável, documentar o mecanismo ausente e testar a alternativa escolhida.

### TESTE E — Botão com animação herdada

Utilizar template compartilhado.

Criar vínculo sem destruir outras instâncias.

### TESTE F — Dois botões diferentes

Cada botão deve iniciar somente sua animação configurada.

### TESTE G — Animações no destino correto

Selecionar destino pela Hierarquia e confirmar que outro controle não é afetado.

### TESTE H — Referências entre arquivos

Botão em um arquivo e animação definida em outro.

Resolver dependências e exportar corretamente.

### TESTE I — Undo/Redo

Criar ação, desfazer, refazer e verificar integridade.

### TESTE J — Presets

Inserir presets e validar JSON.

### TESTE K — Tutorial

Executar cada aula do começo ao fim.

Verificar que os passos correspondem aos botões reais da interface.

### TESTE L — Minecraft

Executar cenários suportados no Minecraft.

Comparar comportamento com o Studio.

Não declarar validação no jogo sem ter executado o teste.

---

## 17. EXPLICAÇÃO OBRIGATÓRIA APÓS IMPLEMENTAR

Ao terminar, apresente uma explicação detalhada em português brasileiro.

**Não apenas descreva a arquitetura. Ensine como eu faço.**

### Quero três tutoriais escritos

**Tutorial A: Como clicar em um botão e tocar uma animação.**

**Tutorial B: Como fazer um toggle mostrar e ocultar um painel.**

**Tutorial C: Como fazer um toggle executar efeitos de ativação e desativação.**

Para cada tutorial, informe:

- Onde clicar.
- Nome exato dos menus.
- O que selecionar.
- O que digitar.
- O que configurar.
- Como testar.
- Como salvar.
- Como exportar.
- Como verificar no Minecraft.
- O que fazer se não funcionar.

Use os nomes dos controles que realmente foram implementados.

Se determinado recurso não puder ser realizado somente com JSON UI, explique isso claramente e ensine a alternativa implementada.

Não apresente passos para menus que não existem no aplicativo.

---

## 18. MATRIZ V0.8 E BUILD

Atualize:

- `V0.8_REQUIREMENTS.json`
- `V0.8_FUNCTIONAL_GROUPS.json`
- `V0.8_PROGRESS.md`
- `V0.8_TEST_RESULTS.md`
- `V0.8_BLOCKERS.md`
- `V0.8_HANDOFF.md`

Preserve todos os IDs anteriores.

Marque este conjunto como:

**P0 — AÇÕES, EVENTOS, BOTÕES, TOGGLES E ANIMAÇÕES**

### Próxima build

Depois de implementar e validar este módulo, gere um **build interno de teste**, com versão correspondente ao estado real do projeto.

Não anuncie esse build como a versão final 0.8 Beta enquanto a auditoria geral continuar pendente.

Se puder, gere o executável Windows x64 e valide sua inicialização.

### Continuidade

Se a sessão atingir um limite técnico:

- Salve as alterações.
- Atualize o handoff.
- Registre testes executados.
- Indique o próximo requisito.
- Retome na próxima execução disponível.

Não declare esta prioridade concluída apenas porque adicionou a interface visual do Editor de Ações.

Ela só estará completa quando as conexões funcionarem, persistirem no JSON, forem exportáveis e os tutoriais estiverem corretos.

---

# RESULTADO FINAL ESPERADO

Quero conseguir abrir o Bedrock UI Studio e fazer isto:

**EXEMPLO 1**

Selecionar botão → Adicionar ação → Reproduzir animação → Escolher destino → Escolher animação → Testar → Salvar → Exportar.

**EXEMPLO 2**

Selecionar toggle → Adicionar ação → Ao ativar → Mostrar painel → Escolher destino → Testar.

**EXEMPLO 3**

Selecionar toggle → Ao desativar → Ocultar painel → Testar.

**EXEMPLO 4**

Configurar animação de entrada e saída conforme os mecanismos válidos do Minecraft e compreender as limitações quando existirem.

Tudo com:

- Inspector intuitivo.
- Editor visual de conexões.
- Presets funcionais.
- Código JSON correto.
- Animações integradas.
- Diagnósticos úteis.
- Tutorial interativo.
- Explicação prática em português.

## REGRA FINAL

**A PRIORIDADE DA PRÓXIMA BUILD É FAZER AS AÇÕES DOS BOTÕES E TOGGLES FUNCIONAREM E ME ENSINAR A UTILIZÁ-LAS.**

Não quero apenas mais um botão chamado "Adicionar ação" que só funciona no preview.

**Quero configurar visualmente, compreender como funciona, salvar, exportar e conseguir reproduzir o comportamento dentro do Minecraft Bedrock.**

Conclua esse módulo antes de voltar a ampliar as demais funcionalidades da versão 0.8 Beta.

### Enquanto isso, como funciona no JSON UI atual?

Para um botão executar uma animação, o princípio é:
```json
"anim_mover": {
  "anim_type": "offset",
  "duration": 0.5,
  "from": [0, 0],
  "to": [50, 0],
  "play_event": "button.mover"
}
```

O botão precisa emitir o mesmo identificador:
```bash
"$pressed_button_name": "button.mover"
```

E o controle de destino precisa referenciar a animação em `anims`. Esses três pontos — evento, animação e destino — precisam estar corretamente conectados.

Para um toggle mostrar ou ocultar um elemento, o mecanismo documentado é ligar `#toggle_state` a `#visible` por um binding de visualização.

Isso já oferece dois exemplos concretos para o Codex implementar e transformar em tutoriais interativos dentro do Studio. O terceiro exemplo, com animações distintas ao ligar e desligar, deverá ser validado tecnicamente antes de ser oferecido como funcionalidade nativa.





ando tem muitas coisas que ainda nao aparecembem nas ui como o botao realms no atrat_scren ou os botoes da enchant_table e tal aquele botao que tem o icone do xp e dos textos... sentindo que a posicao do fechar e tal do botao da janela de edicao de imagem e tal... eu quero que alem disso tenha uma opcao de abrir em um editor esterno e tal... como libresprite ou asesprite entre outros ou qualquer um, ai ele vai perguntar o caminho da imagem gera uma copia no cmamino o codigo usar esse caminho e ele abre a imagem do caminho neste app, e esses botoes era para ta na area do preview e usando o ctrl em um caminho tipo o "elemento@namespace.elemento2" me faz ficar com o preview mostrando apenas este elemento e tal... o jogador ja tem essa opcao, entao nao acho que preciso fazer isso sempre de padrao poderia ficar normal ou como ja tava e vc nao fez o canvas infinito no editor de imagens al;em de que a fidelidade ta muito comprometida onde ui que usam o tamanho da tela etal continuam mostrando na preview sem se adaptar a tela:sinto falta d eum botao para dar reset no cache ou no app inteiro nas opcoes, e ainda quero muito o tutorial me ensinando a por um botao ou toggle para executar algo como por exempo uma animacao quando clicado e tal, mas sem usar codigoso canvas infinito nao teira scroll algon e depois que soltar o botao direto ele nao mostra o menu dele, alem disso o zoom era sem apertar o ctrl e quero que com dois cliques no preview de para selecionar os panel ou seja oq for que esteja vazio ou tranparente, alem disso que a visualizacao deles fique nocanto superior direito jonto com outras opces um olho para ocultar ou nao alem disso o inventario com o padrao sendo o menu lateral coloca mais destacado os toggles do desing e animacao alem disso sinto que ao editar uma imagem no caso tamanho e e offset nao precise clicar apenas nos pixels dela pode ser na area em volta e quero que como nao vamos usar o scrol + ctrl para zoom eu quero muito que isso va ocultando as layer de cima para baixo oucultando ou voltando a mostra e na vizualizacao das layers em 3d eu queria que tivesse botoes para inverter as direcoes do mouse e tal...(mas so nessa area), Concluir e validar o Bedrock UI Studio 0.8 conforme a matriz e as instruções humanas vigentes neste chat, preservando todas as funcionalidades, alterações do checkout, packs/mundos originais e test/beacon-photo.js. Manter P0 de workspace Ore UI contextual, fidelidade e In Game responsivo. Prosseguir do handoff atual com autocomplete dinâmico, navegação bidirecional Monaco, opções compactas, dropdown composto e assistente How to Play sem código/tutorial, depois demais requisitos implementáveis. Registrar evidências reais, auditoria e testes humanos pendentes; não gerar release 0.8 nem desligar o PC enquanto a auditoria integral e validações humanas exigidas não estiverem aprovadas. Não executar scripts de add-ons, enviar código/binários a terceiros ou contornar proteções do Windows.e por favor editar funcoes para togle e botoes em tempo real poelo inpector e com o botao direito do mouse para eu fazer muito mais coisas e melhore mais ainda e coloque mais exemplos de preview na documentacao masi elementos e tal alem de explicar melhor tudo e faca o seguinte no auto save e tal faca o ctrl z ser salvo todos os undos e tal... tipo um controlador de versao entao abrindo um arquivo que ja abri antes ou se sem querer fechei e abri dnv algum ui os ctrl z ainda vai funcionar perfeitamente



e tenha em mente que sempre vc deve usar o estilo de layout e etc.. da ore_ui percebi que tem muito tempo que vc parou de usar isso:

# Documentação completa da Ore UI — Minecraft Bedrock

Vou reunir as informações sobre a Ore UI, incluindo documentação técnica, código-fonte, arquitetura, componentes visuais, ferramentas de desenvolvimento, limitações e possibilidades de integração com o seu Bedrock UI Studio.

Há uma distinção importante desde o início: a Ore UI não é simplesmente uma versão nova da JSON UI. Ela é uma interface moderna do Minecraft Bedrock construída com tecnologias web e o motor Coherent Gameface. Já a JSON UI tradicional utiliza arquivos `.json` em pacotes de recursos. Essa diferença determina o que é possível modificar, reproduzir ou testar em um editor externo.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://pt.minecraft.wiki\&sz=32)

Minecraft Wiki+2



## 1. Fontes principais para estudar a Ore UI

[Download the mod Ore UI Utilities Add-on (1.21) – MCPE/Bedrock Mod for Minecraft: Bedrock Edition for free from the DLCfun site](https://images.openai.com/static-rsc-4/tScv5b7nG3Pkf_qlFoJIMHprdYChWBVPchLDa_2C4aI_5iejM8ghhivIuSPPVHLDmPwzYvov-FomtIIBV6pQTDG2UtbsTM6mV3VUtqQB7Oe6YINAJfASjlp2Yb1w7ekefSArxX2thnxCZcF_lfSIlc9BBSPP-EuAkIP0bng6HdA?purpose=inline)

Ore UI — código-fonte oficial

Repositório principal no GitHub da Mojang.

[Abrir repositório Ore UI](https://github.com/Mojang/ore-ui?utm_source=chatgpt.com)

É o primeiro lugar para investigar os componentes, a organização do código, os estilos, os exemplos e o histórico de desenvolvimento disponíveis publicamente.

[【マイクラ統合版】DDUIを使う方法『OreUI』 #ScriptAPI｜かろん](https://images.openai.com/static-rsc-4/4ObbP6ViDzuZjeebJ0K1oymYawz4glkjCpeXKUKxdyil_DBtSrtNvyz81J7jEp_kn9KjIGgX5jmFCrWCVCrscpdbbFAHSHERHsTzIFTMF3jQL_ff_TKtSk5vYWxZdJqjlp06bXJr2lq52PJF4bcEfzPMrofNddBRCOOum344nOs?purpose=inline)

Design System da Ore UI

Referência visual dos controles e estados.

Disponível na página de desenvolvedor da Ore UI dentro do Minecraft, conforme a versão do jogo. Inclui exemplos de botões, caixas de seleção, menus suspensos, controles deslizantes, campos de texto e abas.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://pt.minecraft.wiki\&sz=32)

Minecraft Wiki



[Minecraft \[Bedrock Edition\] - หลุด UI แบบใหม่! ที่จะนำมาใช้ใน Minecraft อนาคตอันใกล้นี้... ชอบกันมั้ย | ชุมชนชาว Minecraft ประเทศไทย (Minecraft Thailand Community)](https://images.openai.com/static-rsc-4/V8NphiM-niQCSd-guVqA4-YHpUlYhHakxIwW8N5_g-W1EkLOUiQApDtTZMu0SdHyJdRcZbps-lXGUaYqk3wbdB9dpO-v80QR--ju2Fj2an1LKpL8Jsnv_7Yf4uOLOvp1k-liQK3wjowP3pLzII7wxWm7YkudC8goNWpbZQsLktQ?purpose=inline)

Ore UI Customizer

Ferramenta comunitária de inspeção e personalização.

[Abrir documentação do Ore UI Customizer](https://wiki.8crafter.com/ouic/general/general-information?utm_source=chatgpt.com)

Uma fonte útil para investigar recursos de depuração, temas e inspeção da interface. É um projeto comunitário, não a documentação oficial da Mojang.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://wiki.8crafter.com\&sz=32)

Ore UI Customizer Wiki



[GitHub - gamezaSRC/JSON-UI-Web-Editor: A visual editor for Minecraft Bedrock JSON UI, designed to make creating and editing complex UI screens much easier. · GitHub](https://images.openai.com/static-rsc-4/5XgsYbilfjcra6x1oD_iNaYMeVImj28negLdtIiGmsuX5F2C3FKefBC5nTz9YLF94nQoYQfzTxgmiXWQSTVxVMvAZCCBamz05bq7r98bspUlGfg_LxvFs0ksw0o0oMUjBdft7HXt7NMkVly1tIQsJgJWpLVn9KsC9DUKF-YnT_8?purpose=inline)

Documentação da JSON UI

Referência complementar para interfaces legadas.

[Bedrock Wiki — JSON UI Documentation](https://wiki.bedrock.dev/json-ui/json-ui-documentation?utm_source=chatgpt.com)

Ajuda a distinguir as interfaces personalizáveis por resource packs das telas implementadas internamente com Ore UI.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://wiki.bedrock.dev\&sz=32)

Bedrock Wiki



## 2. O que existe realmente no código aberto

A documentação oficial do repositório esclarece um detalhe importante: o GitHub `Mojang/ore-ui` não contém necessariamente o código completo de todas as telas do Minecraft. É um repositório de componentes e infraestrutura compartilhados para construção de interfaces.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1



|   |
| - |

Componente

|   |
| - |

O que sabemos

|   |
| - |

React

|   |
| - |

Biblioteca usada para construir interfaces

|   |
| - |

TypeScript

|   |
| - |

Linguagem usada no projeto

|   |
| - |

`@react-facet`

|   |
| - |

Gerenciamento de estado reativo por observables

|   |
| - |

`@mojang/react-gamepad`

|   |
| - |

Navegação declarativa de foco com controle; o README o descreve como trabalho em desenvolvimento

|   |
| - |

Exemplos de benchmarking

|   |
| - |

Material para investigar desempenho

|   |
| - |

Documentação

|   |
| - |

Site público do pacote React Facet e documentação do repositório

|   |
| - |

Licença

|   |
| - |

MIT no repositório público

Fontes: [repositório oficial](https://github.com/Mojang/ore-ui?utm_source=chatgpt.com) e [documentação React Facet](https://react-facet.mojang.com/?utm_source=chatgpt.com).&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1



Isso significa que você pode estudar e reutilizar os componentes publicados conforme a licença, mas não deve presumir que encontrará o código-fonte de telas como Inventário, Configurações ou Jogar, nem que todos os componentes internos do jogo estão disponíveis.

## 3. Arquitetura e tecnologias

Interface do jogo

Telas, menus, campos e controles

React + TypeScript

Componentes e composição da interface

React Facet

Estado reativo e atualização eficiente da interface

Coherent Gameface

Tecnologia de execução da interface no jogo

Visão conceitual da arquitetura. Não representa uma sequência completa de chamadas internas confirmada pela Mojang.

O uso de React, TypeScript e React Facet é documentado no repositório público. A utilização do Coherent Gameface na Ore UI do Minecraft é descrita pela documentação comunitária.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1



### Documentação técnica do React Facet

Links para consulta:

- [Site oficial do React Facet](https://react-facet.mojang.com/?utm_source=chatgpt.com).
- [Código-fonte do pacote \`@react-facet\`](https://github.com/Mojang/ore-ui/tree/main/packages/@react-facet?utm_source=chatgpt.com).
- [Exemplos de benchmarking](https://github.com/Mojang/ore-ui/tree/main/examples/benchmarking?utm_source=chatgpt.com).
- [Orientações de contribuição](https://github.com/Mojang/ore-ui/blob/main/CONTRIBUTING.md?utm_source=chatgpt.com).
- [Versões e histórico de alterações](https://github.com/Mojang/ore-ui/releases?utm_source=chatgpt.com).

O React Facet merece atenção especial: ele usa observables para atualizar partes da interface conforme os dados mudam. Isso é útil para menus com inventários, listas, indicadores e estados que mudam frequentemente, sem reconstruir desnecessariamente toda a tela.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1



## 4. Componentes visuais e estados da interface

A página de desenvolvedor da Ore UI no próprio Minecraft é uma referência importante para observar o sistema visual. A documentação comunitária registra exemplos de estados de controles como os seguintes.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://pt.minecraft.wiki\&sz=32)

Minecraft Wiki



[Creating "Create New World" | Minecraft](https://images.openai.com/static-rsc-4/yzWUvtHP_HplCN9S8Zzmshpl5z83HHRrf4sbRbZ1C1iGkoQGz-sEVRtN1BkjxRF-p0eOc3x7LO0XPGEyw71hedFP9cjbmTu_eEGxUBztOELQH6HQDMtLkwdO4tRviSThJ-mtJ54h1l7CSybraAbQ5oVIH9Hmr6N3rlIcovvbAPA?purpose=inline)

Botões

Variantes hero, primária, secundária e destrutiva. Observe os estados normal, pressionado, desabilitado e o tratamento visual de foco quando disponível.

[Light Mode Ore UI - Minecraft Bedrock Texture Packs - CurseForge](https://images.openai.com/static-rsc-4/71QfI6dLSluYaUrqEVCaS696hW5FAvgwjKWJnwp0nplCJW4bLW2RRN66sF--IepR0oWncNvqtxnamPqz_PGJ_lN9Of_IROKziwHGvIeC-RuLpq553D4wGchq-0k6_G1AOXYkK8xkOHW61uCb4D1p_Ki8v3jhjws4-plpHNDXsbA?purpose=inline)

Controles de seleção

Caixas de seleção, botões de opção e alternâncias. São úteis para comparar estados selecionados, não selecionados e desabilitados.

[Bedrock Preview UI - Minecraft Bedrock Addons - CurseForge](https://images.openai.com/static-rsc-4/QInPWu_2YQ1LHW4hgS6sCCg0HgKC2dQNXkLM-IsC0uZO335WKUt60_fvo1GnESLvYprQ3H7xhiG0H2I2OXFAHMKCZNHNwCyqx1kquOZvPtnIt1gPW0Ps9OqAgou622arytMu6wGKssRRTDMx3pkmPok54VUO4DSOd3f1WP-jTYg?purpose=inline)

Entrada de dados

Campos de texto, seletores suspensos e sliders. Compare o foco, os limites, a apresentação dos valores e a adaptação a diferentes tamanhos de tela.

[OreUI Recreation - Minecraft Resource Packs - CurseForge](https://images.openai.com/static-rsc-4/0uyBSVTW4R2pJ-ud6EL6_oSPckM-RW9rgSqpns3AJVhc2n4-OiZrFmHeozSDM4Jt5Znl91wTWlXxojPXxUdj3nty2R4mqHiGV4gE3v-DKdlbIJmwOiULB2QA7yZ9XSyxrZfwH4WZi-Cs6D-TQSkKaEn8Al69SfJw4QR0MLqiQKs?purpose=inline)

Navegação e layout

Abas, áreas de conteúdo, cabeçalhos e navegação. A Ore UI pode dimensionar diferentes seções separadamente e adaptar alguns controles à escala disponível.

Essas categorias descrevem os elementos apresentados como exemplos no sistema de design; não são uma garantia de que cada componente seja exportado como uma biblioteca pública ou esteja disponível para addons.

## 5. Ore UI, JSON UI e DDUI: diferenças essenciais

Existe uma terceira tecnologia que vale estudar junto com a Ore UI: a Data-Driven UI (DDUI). Ela permite que criadores de addons construam formulários reativos usando o módulo `@minecraft/server-ui`. Não é a mesma coisa que modificar as telas internas da Ore UI.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

Microsoft Learn+1



|   |
| - |

Recurso

|   |
| - |

JSON UI

|   |
| - |

Ore UI

|   |
| - |

DDUI

|   |
| - |

Finalidade

|   |
| - |

Personalizar interfaces via resource pack

|   |
| - |

Interface moderna interna do jogo

|   |
| - |

Criar formulários para addons

|   |
| - |

Tecnologia

|   |
| - |

JSON declarativo

|   |
| - |

React, TypeScript e Gameface

|   |
| - |

API de scripts do Minecraft

|   |
| - |

Personalização

|   |
| - |

Alteração de controles e layouts

|   |
| - |

Não é diretamente modificável por resource packs

|   |
| - |

Personalização dentro dos controles e recursos expostos pela API

|   |
| - |

Atualização dos dados

|   |
| - |

Depende de bindings e controles

|   |
| - |

Arquitetura interna própria

|   |
| - |

Observables reativos

|   |
| - |

Uso em addons

|   |
| - |

Sim

|   |
| - |

Não diretamente como substituta da JSON UI

|   |
| - |

Sim, com os requisitos de versão e API

|   |
| - |

Preview em editor externo

|   |
| - |

Possível interpretar JSON

|   |
| - |

Exige reproduzir a interface ou integrar a implementação acessível

|   |
| - |

Pode simular formulários, mas a execução real depende do jogo

Fontes: [JSON UI](https://wiki.bedrock.dev/json-ui/json-ui-intro?utm_source=chatgpt.com) e [Documentação oficial da DDUI](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/intro-to-ddui?view=minecraft-bedrock-stable\&utm_source=chatgpt.com).&#x20;

[image](https://www.google.com/s2/favicons?domain=https://wiki.bedrock.dev\&sz=32)

Bedrock Wiki+1



## 6. Documentação oficial da DDUI

Para quem desenvolve addons, estes são os recursos mais práticos da documentação Microsoft:

Introdução e exemplos

[Introduction to the Data-Driven UI Framework](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/intro-to-ddui?view=minecraft-bedrock-stable\&utm_source=chatgpt.com)

API de CustomForm

[Referência da classe CustomForm](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/customform?view=minecraft-bedrock-experimental\&utm_source=chatgpt.com)

Módulo de interface para scripts

[Referência de @minecraft/server-ui](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui?utm_source=chatgpt.com)

A documentação de DDUI inclui `CustomForm`, `MessageBox`, valores `ObservableString`, `ObservableNumber` e `ObservableBoolean`, callbacks nos botões e controles dinâmicos. Verifique a versão do Minecraft e o estado experimental ou estável indicado na documentação antes de usar cada recurso.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

Microsoft Learn+1



## 7. Como investigar a instalação do Minecraft no Windows

Como você está desenvolvendo o Bedrock UI Studio, uma investigação local pode complementar o código aberto.

A wiki comunitária identifica o caminho `Content/data/gui/dist/hbui` como localização dos arquivos internos relacionados à interface Ore UI em determinadas instalações do Bedrock.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://pt.minecraft.wiki\&sz=32)

Minecraft Wiki



O caminho exato pode variar conforme a edição e o método de instalação. Use o diretório real da instalação encontrada no seu computador, sem presumir que todas as versões possuem a mesma estrutura.

Você pode procurar por:

- Arquivos JavaScript e módulos da interface.
- Bundles e mapas de origem, se distribuídos.
- Arquivos de estilos e recursos visuais.
- Traduções, fontes e imagens utilizadas pelos menus.
- Nomes de telas, componentes e identificadores.
- Referências a React Facet, Gamepad e controles de navegação.

Limitação importante: encontrar arquivos compilados não significa ter acesso ao código original, aos nomes internos completos ou à implementação reproduzível. A ausência de mapas de origem também pode impedir uma inspeção mais detalhada.

Faça essa análise para estudo e compatibilidade, respeitando as licenças e os termos aplicáveis. Não presuma que os arquivos internos possam ser redistribuídos no seu editor.

## 8. O que eu priorizaria no Bedrock UI Studio

Prioridade 1 — coletar e catalogar os arquivos

Indexar os arquivos públicos do repositório oficial e as referências acessíveis na instalação local. Registrar versões, caminhos, hashes e dependências.

Prioridade 2 — criar uma biblioteca de componentes

Separar botões, campos, sliders, toggles, abas, estados de foco, estilos e escalas. Manter claro quais elementos são oficiais, quais são reproduções e quais são próprios do editor.

Prioridade 3 — modo de pré-visualização Ore UI

Construir uma prévia inspirada no sistema visual, com diferentes resoluções, escala de interface, navegação por teclado e controle e estados interativos.

Prioridade 4 — simulação de dados reativos

Usar um modelo interno de estado e observables para simular valores dinâmicos, sem afirmar que isso executa o código interno do Minecraft.

## 9. Lista consolidada de referências

|   |
| - |

Recurso

|   |
| - |

Link

|   |
| - |

Repositório oficial da Ore UI

|   |
| - |

[GitHub](https://github.com/Mojang/ore-ui?utm_source=chatgpt.com)

|   |
| - |

README e arquitetura

|   |
| - |

[README](https://github.com/Mojang/ore-ui/blob/main/README.md?utm_source=chatgpt.com)

|   |
| - |

Documentação React Facet

|   |
| - |

[React Facet](https://react-facet.mojang.com/?utm_source=chatgpt.com)

|   |
| - |

Código do React Facet

|   |
| - |

[Pacote](https://github.com/Mojang/ore-ui/tree/main/packages/@react-facet?utm_source=chatgpt.com)

|   |
| - |

Histórico de versões

|   |
| - |

[Releases](https://github.com/Mojang/ore-ui/releases?utm_source=chatgpt.com)

|   |
| - |

Documentação DDUI

|   |
| - |

[Microsoft Learn](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/intro-to-ddui?view=minecraft-bedrock-stable\&utm_source=chatgpt.com)

|   |
| - |

API CustomForm

|   |
| - |

[Referência da API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/customform?view=minecraft-bedrock-experimental\&utm_source=chatgpt.com)

|   |
| - |

Wiki Ore UI

|   |
| - |

[Minecraft Wiki](https://minecraft.wiki/w/Ore_UI?utm_source=chatgpt.com)

|   |
| - |

Ore UI Customizer

|   |
| - |

[Documentação comunitária](https://wiki.8crafter.com/ouic/general/general-information?utm_source=chatgpt.com)

|   |
| - |

JSON UI

|   |
| - |

[Bedrock Wiki](https://wiki.bedrock.dev/json-ui/json-ui-documentation?utm_source=chatgpt.com)

Conclusão: o caminho mais produtivo é combinar o repositório oficial da Mojang, a documentação do React Facet, o design system observado dentro do jogo e a inspeção da instalação local. Isso oferece uma base sólida para desenvolver um modo de pré-visualização da Ore UI no Bedrock UI Studio, sem confundir a reprodução visual com a execução real da interface do Minecraft.

Esta é uma compilação das principais fontes e informações verificáveis que encontrei, não uma extração integral de todos os arquivos ou de todo o código interno da Ore UI.