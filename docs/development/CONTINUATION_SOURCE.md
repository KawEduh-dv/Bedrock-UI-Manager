# CODEX — BEDROCK UI STUDIO 0.8_BETA: CONTINUAÇÃO OBRIGATÓRIA ATÉ A CONCLUSÃO DOS DOIS ANEXOS

## INSTRUÇÃO PRINCIPAL — LEIA COM ATENÇÃO

Você está continuando o desenvolvimento do **Bedrock UI Studio**.

Estou fornecendo dois anexos com os requisitos completos do projeto:

1. **BEDROCK UI STUDIO — BETA FINAL: CORREÇÃO UNIVERSAL, EDITOR VISUAL COMPLETO, ANIMAÇÕES, HOVER, INTERAÇÕES, POCKET E FIDELIDADE.**
2. **CODEX — CONTINUAR BEDROCK UI STUDIO E ENTREGAR O EXECUTÁVEL BETA OBRIGATORIAMENTE.**

**Os dois anexos são a especificação de trabalho. Leia-os integralmente. Não implemente somente as primeiras seções.**

A versão atual está na linha `0.7.14-beta`, com funcionalidades parcialmente implementadas.

O objetivo é implementar, integrar, corrigir e validar todos os requisitos tecnicamente realizáveis desses anexos e, **somente após sua conclusão**, preparar a versão:

# BEDROCK UI STUDIO 0.8_BETA

Esta não é uma tarefa para implementar três melhorias, passar alguns testes e encerrar.

**O objetivo é concluir o escopo completo, não apenas avançar parcialmente.**

---

## 1. CONTINUE DE ONDE PAROU

Não comece outro projeto.

Não refaça sistemas que já existem.

Não substitua funcionalidades parcialmente implementadas sem primeiro examiná-las.

Antes de alterar código:

1. Inspecione o repositório.
2. Execute `git status`.
3. Identifique alterações não commitadas.
4. Consulte os últimos commits e diffs.
5. Localize trabalhos parcialmente concluídos.
6. Leia os dois anexos completos.
7. Compare seus requisitos com a implementação atual.
8. Execute os testes existentes.
9. Identifique o que falta.
10. Continue a implementação real.

Preserve arquivos, configurações, recursos, traduções e funcionalidades anteriores.

Não utilize operações destrutivas para limpar o projeto.

---

## 2. NÃO ENCERRAR APÓS UMA ENTREGA PARCIAL

Nas execuções anteriores, você informou resultados como:

- Auto-key implementado.
- Autocomplete melhorado.
- Aba Animações adicionada.
- Testes unitários aprovados.

Mas também confirmou que diversos requisitos continuavam pendentes.

**Esse comportamento não deve se repetir como se representasse a conclusão da tarefa.**

Passar testes existentes não significa que todos os requisitos foram implementados.

Ao terminar uma funcionalidade, continue para a próxima pendente.

Ao corrigir um bug, continue para os outros bugs conhecidos.

Não considere a versão `0.8_beta` concluída apenas porque o projeto compilou.

### Regra de conclusão

Somente declare a tarefa completa quando:

- Todos os requisitos implementáveis estiverem concluídos.
- Os recursos não suportados pelo JSON UI estiverem investigados e documentados com evidências.
- Todos os testes necessários tiverem sido executados ou suas limitações estiverem registradas.
- Os bloqueadores críticos tiverem sido corrigidos.
- O executável final estiver gerado e validado.

---

## 3. SISTEMA DE CONTINUIDADE ENTRE SESSÕES

Como uma sessão pode atingir o limite de tokens ou execução, implemente um mecanismo persistente de acompanhamento.

Crie no repositório:

```text
docs/development/
    V0.8_REQUIREMENTS.md
    V0.8_PROGRESS.md
    V0.8_TEST_RESULTS.md
    V0.8_BLOCKERS.md
    V0.8_HANDOFF.md
```

### V0.8_REQUIREMENTS.md

Transforme os dois anexos em uma matriz única de requisitos.

Para cada requisito, registre:

- Identificador.
- Origem no anexo.
- Descrição.
- Arquivos envolvidos.
- Critério de aceitação.
- Teste necessário.
- Status.
- Dependências de implementação.

Não omita requisitos apenas para reduzir a lista.

### V0.8_PROGRESS.md

Utilize estados:

- Pendente.
- Em desenvolvimento.
- Implementado.
- Testado.
- Validado.
- Bloqueado por limitação comprovada.

**Implementado não significa testado.**

Uma funcionalidade visual não está concluída enquanto não for possível usá-la e salvar seu resultado corretamente.

### V0.8_TEST_RESULTS.md

Registre:

- Comando executado.
- Resultado.
- Ambiente.
- Testes de interface.
- Testes de exportação.
- Testes no Minecraft, quando disponíveis.
- Evidências.
- Falhas.

Não invente testes que não foram executados.

### V0.8_BLOCKERS.md

Registre somente impedimentos reais, com causa, evidências e alternativas.

Não utilize expressões vagas como "funcionalidade complexa" ou "precisa de mais tempo".

### V0.8_HANDOFF.md

Este é o arquivo mais importante para continuidade.

Antes de uma interrupção, registre:

- Última funcionalidade concluída.
- Arquivos modificados.
- Estado do Git.
- Testes executados.
- Problema atual.
- Próxima alteração exata.
- Próximo teste.
- Próximo requisito da matriz.

Se uma execução for interrompida, a seguinte deve começar lendo esse arquivo e continuar dali.

---

## 4. GERENCIAR LIMITES DE TOKENS SEM PERDER O TRABALHO

Não desperdice o contexto repetindo os anexos integralmente nas respostas.

Trabalhe por unidades técnicas coerentes.

Após cada unidade:

1. Finalize a alteração em estado consistente.
2. Execute os testes correspondentes.
3. Atualize a matriz.
4. Registre o resultado.
5. Continue para a próxima unidade.

Se perceber que a execução está perto do limite:

- Não inicie uma refatoração enorme que não conseguirá concluir.
- Preserve o estado do projeto.
- Atualize o handoff.
- Registre o próximo passo exato.
- Não declare a versão concluída.

Na próxima execução, continue automaticamente a partir desse estado, sem voltar às tarefas já testadas, salvo quando houver regressão.

**Nunca marque um requisito como concluído somente porque a sessão terminou.**

Não prometa execução em segundo plano quando o ambiente não oferecer esse recurso.

---

## 5. ORDEM OBRIGATÓRIA DE IMPLEMENTAÇÃO

Utilize a matriz dos anexos e respeite suas dependências técnicas.

### ETAPA A — Estabilidade e fidelidade

Priorizar:

- Crashes.
- Congelamentos.
- Baixo FPS.
- Vazamentos de memória.
- Flicker.
- Textos e imagens borrados.
- Texturas distorcidas.
- Geometria e anchors.
- Percentuais.
- 9-slice.
- Close button da bigorna.
- Inventory.
- HUD.
- Variantes Pocket.
- Exportação válida.

### ETAPA B — Editor visual

Concluir:

- Seleção simples.
- Seleção múltipla por área.
- Movimento simultâneo.
- Grid e Stack Panel.
- Reorganização interna por duplo clique.
- Desagrupamento explícito.
- Edição de controles herdados.
- Edição de factories.
- Edição contextual de Screen Contents.
- Inspector funcional.
- Smart Guides.
- Propriedades editáveis.
- Copiar e colar entre interfaces.
- Undo/Redo.

### ETAPA C — Interações e recursos

Concluir:

- Tooltips.
- Botões.
- Toggles.
- Checkboxes.
- Radio.
- Inputs.
- Ações e conexões.
- Presets completos.
- Dependências automáticas.
- Scroll View.
- Alinhamento de labels.
- Texturas importadas por pasta.
- Slots dinâmicos.
- Contextos de Chat.
- Server Forms.
- Bossbar.
- Raid.
- Cenários universais.

### ETAPA D — Ferramentas avançadas

Concluir:

- Editor de animações inspirado na experiência do Blockbench.
- Timeline.
- Keyframes editáveis.
- Auto-key pelo preview.
- Loop e reprodução.
- Eventos válidos.
- Sincronização JSON ↔ visual.
- Menus de contexto.
- Global Variables.
- UI Defs.
- LANG.
- Autocomplete.
- Diagnósticos.
- Navegação por referências.

### ETAPA E — Experiência do aplicativo

Concluir:

- Painéis recolhíveis.
- Painéis redimensionáveis.
- Janelas móveis.
- Organização do Inspector.
- Contraste e legibilidade.
- Layout persistente.
- Configurações.
- Idioma.
- Tutorial interativo.
- Performance de navegação.

**Essa ordem é uma orientação técnica; ajuste dependências quando necessário, mas não elimine nenhuma categoria dos anexos.**

---

## 6. TESTAR A FUNCIONALIDADE, NÃO APENAS A EXISTÊNCIA DO BOTÃO

Um botão novo na interface não significa que o recurso foi implementado.

Exemplos obrigatórios:

**Tooltip:** adicionar, configurar, salvar, exportar, reabrir e verificar comportamento suportado.

**Animação:** criar, mover playhead, modificar elemento visualmente, gerar keyframe, reproduzir, salvar e validar o JSON.

**Pocket:** abrir composição efetivamente correspondente à variante, preservar diferença do Desktop e validar layout.

**Grid:** selecionar filho por duplo clique, reorganizar dentro do contêiner, salvar e reabrir.

**Inspector:** adicionar uma propriedade real, alterar valor, confirmar modificação no JSON e utilizar Undo/Redo.

**Factory:** editar definição ou override compatível sem destruir coleção dinâmica.

**UI Defs:** abrir gerenciador correto, editar registros e fechar sem deixar painéis fantasmas.

**Bossbar:** resolver coleção/bindings reais e renderizar usando cenário de teste.

**Conexão:** configurar evento, vincular destino, exportar mecanismo válido e testar quando possível.

**Textura:** importar pasta, resolver caminho, usar 9-slice correto e evitar distorções.

**Inventário:** testar normal e Pocket, slots e painel de receitas.

Para todos os requisitos, implemente casos de aceitação específicos.

---

## 7. COMPATIBILIDADE REAL COM MINECRAFT

Utilize:

https://wiki.bedrock.dev/json-ui/json-ui-documentation

E os arquivos de referência correspondentes de Mojang Bedrock Samples.

Diferencie:

1. Funcionalidade comprovadamente representável em JSON UI.
2. Funcionalidade dependente do contexto do jogo.
3. Funcionalidade que exige integração externa.
4. Funcionalidade exclusiva da simulação.
5. Funcionalidade não suportada pela versão-alvo.

Não exporte propriedades inventadas para simular sucesso.

Se um requisito não for tecnicamente possível em JSON UI puro, documente a limitação concreta e ofereça a alternativa válida mais próxima.

**Uma limitação comprovada não deve ser escondida, mas também não deve impedir a implementação dos demais requisitos.**

---

## 8. NÃO GERAR A RELEASE 0.8_BETA ANTES DA CONCLUSÃO

Esta instrução substitui a orientação anterior de gerar uma beta provisória antes do trabalho.

**Agora eu quero a versão 0.8_beta somente depois de concluir os dois anexos.**

Durante o desenvolvimento, você pode executar builds internos para detectar erros.

Porém:

- Não os anuncie como `0.8_beta`.
- Não publique uma release intermediária.
- Não altere antecipadamente a versão final.
- Não classifique a tarefa como concluída.

Quando todos os critérios estiverem satisfeitos, execute a validação final e gere:

`Bedrock-UI-Studio-v0.8.0-beta-windows-x64.exe`

O nome exato pode seguir o padrão de versionamento existente.

O aplicativo deve identificar corretamente sua versão como **0.8 Beta**.

---

## 9. VALIDAÇÃO FINAL DA VERSÃO 0.8_BETA

Antes de empacotar:

1. Revisar toda a matriz de requisitos.
2. Verificar que não existem funcionalidades implementáveis pendentes.
3. Revisar bloqueadores.
4. Executar testes unitários.
5. Executar testes de integração.
6. Executar testes de interface.
7. Verificar importação e exportação.
8. Validar animações.
9. Validar layouts.
10. Validar arquivos vanilla.
11. Validar packs personalizados.
12. Verificar estabilidade.
13. Revisar traduções.
14. Revisar tutorial.
15. Verificar dependências.
16. Confirmar ausência de regressões críticas.

Casos de regressão obrigatórios:

- Anvil.
- Anvil Pocket.
- Inventory.
- Crafting Table.
- Cartography.
- HUD.
- Bossbar.
- Start Screen.
- Chat.
- Server Forms.
- Action Forms.
- Factories.
- Grid.
- Stack Panel.
- Editor de animações.
- UI Defs.
- Global Variables.
- LANG.

Realize testes no Minecraft quando o jogo e a automação estiverem disponíveis.

Caso contrário, registre explicitamente o que ainda necessita de validação dentro do jogo.

Não invente aprovação.

---

## 10. GERAR O EXECUTÁVEL FINAL

Somente depois da validação:

1. Atualize a versão para `0.8_beta`.
2. Execute o build de produção Windows x64.
3. Gere o `.exe` real.
4. Inclua os recursos necessários.
5. Inclua traduções e tutorial.
6. Não dependa de servidor de desenvolvimento.
7. Verifique a existência do artefato.
8. Verifique o tamanho.
9. Calcule SHA-256.
10. Teste a inicialização em Windows quando possível.
11. Gere notas de versão.
12. Gere relatório de testes.

Pasta de saída:

```text
artifacts/
  v0.8_beta/
    windows/
      Bedrock-UI-Studio-v0.8.0-beta-windows-x64.exe
      SHA256SUMS.txt
      RELEASE_NOTES.md
      TEST_REPORT.md
```

Adapte apenas se o empacotador exigir estrutura diferente.

Não coloque código-fonte do aplicativo no pacote de distribuição.

Não publique repositório ou release sem autorização.

Se o build Windows exigir GitHub Actions, utilize um runner Windows disponível, respeitando as permissões existentes.

---

## 11. PROIBIÇÕES

Não:

- Declarar conclusão parcial como conclusão total.
- Ignorar itens dos anexos.
- Criar apenas a interface sem implementação.
- Marcar funcionalidade como testada sem executá-la.
- Trocar código funcional por placeholders.
- Aplicar correções fixas apenas para arquivos conhecidos.
- Gerar JSON UI incompatível intencionalmente.
- Modificar recursos compartilhados sem controlar impacto.
- Remover funcionalidades anteriores.
- Repetir indefinidamente análises já realizadas.
- Publicar a beta antes de concluir os critérios.
- Prometer continuidade automática se o ambiente não a suportar.

---

## 12. COMUNICAÇÃO

Durante o desenvolvimento, seja econômico nas respostas.

Não explique repetidamente o plano completo.

Concentre-se em editar código, executar testes e atualizar os arquivos de progresso.

Se uma sessão terminar por limite técnico, informe apenas:

- Onde parou.
- O que concluiu.
- O que permanece pendente.
- Qual arquivo de handoff foi atualizado.
- Qual é a próxima ação exata.

**Não chame isso de entrega final.**

Ao retomar, leia o handoff e continue imediatamente.

---

## 13. CONDIÇÃO DE CONCLUSÃO ABSOLUTA

A versão `0.8_beta` só poderá ser considerada pronta quando:

- Os dois anexos tiverem sido integralmente revisados.
- Todos os requisitos implementáveis tiverem sido atendidos.
- As limitações reais estiverem documentadas.
- Os testes previstos tiverem resultados registrados.
- Não houver bugs críticos conhecidos sem tratamento.
- As principais interfaces tiverem passado por regressão.
- Os arquivos exportados permanecerem válidos.
- A compilação Windows tiver sido executada.
- O `.exe` existir realmente.
- O SHA-256 tiver sido calculado.
- Houver relatório da versão.

## ÚLTIMA INSTRUÇÃO

**NÃO PARE NO MEIO PORQUE TERMINOU UMA ETAPA.**

Continue avançando pela matriz de requisitos dos dois anexos.

Se a sessão atingir seu limite técnico, salve o estado, registre exatamente o ponto de continuação e retome na próxima execução disponível.

Não refaça funcionalidades já concluídas.

Não gere uma versão 0.8 incompleta apenas para encerrar a tarefa.

**QUERO O BEDROCK UI STUDIO 0.8_BETA APENAS DEPOIS DA IMPLEMENTAÇÃO E VALIDAÇÃO DO ESCOPO COMPLETO DOS DOIS ANEXOS.**

O resultado final deve ser o aplicativo funcional, o `.exe` Windows e os relatórios de implementação e testes — não apenas uma descrição do que ainda precisa ser feito.