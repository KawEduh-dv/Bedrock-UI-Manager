# CODEX — CONCLUIR 100% DO V0.8_REQUIREMENTS, DO PRIMEIRO AO ÚLTIMO REGISTRO, E ENTREGAR BEDROCK UI STUDIO 0.8_BETA

## ORDEM PRINCIPAL

Continue o desenvolvimento do Bedrock UI Studio no repositório existente.

O arquivo **`docs/development/V0.8_REQUIREMENTS.md`**, ou o arquivo equivalente que contém a matriz de requisitos, é agora o checklist obrigatório desta tarefa.

A matriz original possui 737 registros:

- Primeiro: `BETA-0005`.
- Último: `EXE-0269`.
- Fontes: `BETA_SOURCE.md` e `EXE_SOURCE.md`.

**Sua tarefa é percorrer integralmente essa matriz, sem abandonar requisitos nas seções finais, e concluir todas as funcionalidades tecnicamente implementáveis antes de gerar a versão 0.8_beta.**

Não quero apenas criar documentação, analisar código ou passar nos testes antigos.

Quero implementação, integração, correção, validação e entrega do aplicativo.

## 1. LOCALIZAR E VALIDAR A MATRIZ

Localize o arquivo real de requisitos.

Se o arquivo estiver em JSON, preserve esse formato e utilize um visualizador ou relatório Markdown complementar.

Verifique:

1. Todos os IDs presentes.
2. Ordem e rastreabilidade.
3. Itens duplicados.
4. Requisitos funcionais.
5. Instruções de processo.
6. Critérios de aceitação.
7. Testes.
8. Arquivos envolvidos.
9. Status atuais.

Preserve o vínculo com as linhas originais de `BETA_SOURCE.md` e `EXE_SOURCE.md`.

**Não exclua IDs para aparentar que diminuiu a quantidade de pendências.**

Itens redundantes podem apontar para uma mesma implementação e prova de conclusão, mas todos devem receber uma disposição verificável.

## 2. SUBSTITUIR OS CAMPOS GENÉRICOS

Atualmente existem campos como:

`A localizar na unidade técnica; src/ e test/ existentes`

E:

`Caso de aceitação específico a registrar antes de validar`

Não os considere válidos para encerrar um requisito funcional.

Para cada requisito, registre:

- Arquivos reais identificados.
- Implementação existente.
- O que falta.
- Teste específico.
- Resultado do teste.
- Evidência.
- Status.

Quando vários IDs representarem partes da mesma funcionalidade, agrupe-os numa tarefa técnica comum e vincule todos os respectivos IDs.

Por exemplo:

**Editor de tooltips**

Pode atender vários registros relacionados a texto, background, cor, fonte e eventos de hover.

Mas só marque os registros concluídos depois que essas propriedades realmente funcionarem nos cenários compatíveis.

## 3. DIFERENCIAR OS STATUS

Utilize os seguintes estados:

- `Pendente`: ainda não iniciado.
- `Em desenvolvimento`: implementação em andamento.
- `Implementado`: código existente, ainda não validado.
- `Testado`: testes específicos executados.
- `Validado`: critérios de aceitação satisfeitos.
- `Bloqueado`: impedimento real documentado.
- `Não aplicável`: instrução meramente organizacional ou item comprovadamente fora do contexto, com justificativa.
- `Limitação do JSON UI`: requisito investigado e comprovadamente não exportável da maneira solicitada, com alternativa quando possível.

Nunca marque uma funcionalidade como validada apenas porque um teste genérico passou.

Não classifique algo como impossível sem investigar a versão-alvo e os mecanismos reais do Minecraft.

## 4. PERCORRER TODOS OS REQUISITOS

Implemente um procedimento verificável que percorra a matriz inteira.

Processo:

1. Localizar o próximo requisito funcional não validado.
2. Examinar a implementação existente.
3. Identificar dependências.
4. Corrigir ou implementar o código.
5. Criar testes específicos.
6. Executar os testes.
7. Verificar salvamento e reabertura.
8. Verificar exportação, quando aplicável.
9. Registrar evidências.
10. Atualizar todos os IDs relacionados.
11. Continuar para o próximo requisito pendente.

Respeite as dependências técnicas: é permitido implementar em ordem diferente da numeração se isso evitar retrabalho.

**Não é permitido esquecer os requisitos finais porque os iniciais consumiram o contexto.**

Ao final de cada ciclo, execute uma verificação completa da matriz e liste todos os IDs ainda não validados.

## 5. CONCLUSÃO DAS FUNCIONALIDADES

Os requisitos funcionais precisam resultar em comportamento real do aplicativo.

Isso inclui os sistemas descritos nos anexos, especialmente:

- Editor de animações com keyframes e edição direta pelo preview.
- Tooltips e painéis hover.
- Interações e conexões entre controles.
- Presets com dependências válidas.
- Edição de factories, templates e coleções.
- Slots e botões dinâmicos.
- Grid e Stack Panel.
- Seleção por área e movimentação múltipla.
- Modo Pocket e Desktop.
- Fidelidade visual e geométrica.
- HUD, bossbar, XP e inventário.
- Chat e Server Forms.
- Inspector e propriedades.
- LANG.
- Global Variables.
- UI Defs.
- Autocomplete e diagnósticos.
- Texturas, proporção e 9-slice.
- Organização dos painéis.
- Tutorial.
- Otimização e estabilidade.

**Nenhuma funcionalidade deve ser considerada pronta se apenas existir um botão ou menu sem execução funcional.**

## 6. REGRESSÃO E TESTES

A cada módulo concluído, teste os comportamentos correspondentes.

Ao final, realize regressão integrada em:

- Anvil normal e Pocket.
- Inventory e Crafting Table.
- Cartography.
- HUD e bossbar.
- Start Screen.
- Chat.
- Server Forms.
- Interfaces com factories.
- Add-ons desconhecidos.
- Editor de animações.
- Variáveis e UI Defs.
- LANG.
- Importação de recursos.
- Exportação.

Verifique as alterações visualmente no aplicativo executável, sempre que houver ambiente gráfico.

Não confunda testes unitários aprovados com fidelidade confirmada no Minecraft.

Documente os testes que não puderem ser executados.

## 7. CONTINUIDADE ENTRE SESSÕES

Mantenha atualizados:

`docs/development/V0.8_PROGRESS.md`

`docs/development/V0.8_TEST_RESULTS.md`

`docs/development/V0.8_BLOCKERS.md`

`docs/development/V0.8_HANDOFF.md`

No arquivo de handoff, registre:

- Último requisito trabalhado.
- IDs validados.
- IDs pendentes.
- Arquivos alterados.
- Testes executados.
- Bloqueador atual, se houver.
- Próxima ação exata.

Se a sessão atingir seu limite técnico, preserve as alterações e registre a continuação.

**Na próxima sessão, leia o handoff e retome os requisitos restantes; não comece novamente a análise do projeto inteiro.**

Não assuma que pode continuar automaticamente após o encerramento da sessão sem que o ambiente ofereça esse mecanismo.

## 8. AUDITORIA FINAL DO REQUIREMENTS

Antes de gerar a release, execute uma auditoria automatizada do arquivo completo.

Verifique:

1. Todos os 737 registros originais continuam rastreáveis.
2. Nenhum ID desapareceu.
3. Não existem requisitos funcionais esquecidos.
4. Não existem funcionalidades marcadas como validadas sem evidência.
5. Não existem testes genéricos usados como prova suficiente.
6. Não existem arquivos de implementação ainda desconhecidos em funcionalidades declaradas prontas.
7. Itens repetidos apontam para implementações comprovadas.
8. Instruções antigas conflitantes foram substituídas pelas mais recentes.
9. Limitações estão justificadas.
10. Todos os bloqueadores críticos foram resolvidos.

Gere um relatório consolidado:

```text
AUDITORIA V0.8

Total original: 737

Validados:
Em desenvolvimento:
Pendentes:
Bloqueados:
Não aplicáveis:
Limitações comprovadas:

IDs ainda não resolvidos:
...

Status de liberação da 0.8_beta:
APROVADA / REPROVADA
```

Os números devem ser calculados a partir dos dados reais.

### Regra especial sobre os 737 itens

Nem todos são funcionalidades individuais; alguns são títulos, exemplos ou instruções.

Não desenvolva código desnecessário para cumprir uma frase meramente explicativa.

Classifique esses registros corretamente, mas **não os apague nem os ignore**.

O objetivo é concluir o escopo funcional completo, com rastreabilidade para todos os registros.

## 9. ÚLTIMO REGISTRO: EXE-0269

O percurso só estará integralmente auditado depois de avaliar também o último registro da matriz:

`EXE-0269`

Não pare após a última funcionalidade visual, após os testes unitários ou após a seção de animações.

Percorra também os requisitos finais de empacotamento, testes, relatórios e executável.

### Prioridade da instrução mais recente

O anexo `EXE_SOURCE.md` contém uma orientação anterior para gerar um executável imediatamente.

**Essa orientação foi substituída pelo pedido atual: gerar a versão `0.8_beta` somente depois da implementação e validação do escopo.**

Builds internos para diagnóstico são permitidos, mas não constituem a release final.

## 10. GERAR A VERSÃO 0.8_BETA

Somente quando a auditoria estiver aprovada:

1. Atualize a versão para `0.8_beta`.
2. Execute o build de produção Windows x64.
3. Gere o executável real.
4. Inclua todos os recursos próprios necessários.
5. Inclua traduções e tutorial.
6. Teste a execução sem servidor de desenvolvimento.
7. Verifique importação de arquivos.
8. Verifique edição e salvamento.
9. Verifique animações e cenários.
10. Verifique exportação.
11. Calcule SHA-256.
12. Gere notas da versão.
13. Gere relatório de validação.

Saída esperada:

`artifacts/v0.8_beta/windows/Bedrock-UI-Studio-v0.8.0-beta-windows-x64.exe`

Adapte o caminho apenas se o sistema real de build exigir.

Mantenha o código-fonte privado.

Não publique release ou torne o repositório público sem autorização explícita.

## 11. NÃO DECLARAR CONCLUSÃO PREMATURA

Não encerre dizendo apenas:

- “Implementei algumas melhorias.”
- “Os testes passaram.”
- “O restante pode ser feito depois.”
- “Não gerei o executável porque ainda há funcionalidades pendentes.”

Se a execução não puder continuar por um limite real, registre precisamente o estado e o próximo passo.

Isso será um **handoff intermediário**, não a conclusão da tarefa.

Não esconda funcionalidades pendentes.

Não invente aprovação.

## 12. RELATÓRIO FINAL

Quando o trabalho estiver realmente concluído, apresente:

1. Quantidade de requisitos validados.
2. Quantidade de instruções não aplicáveis ou consolidadas.
3. Limitações justificadas.
4. Funcionalidades implementadas.
5. Bugs corrigidos.
6. Testes executados.
7. Resultados de exportação.
8. Métricas de desempenho.
9. Versão final.
10. Caminho exato do `.exe`.
11. Tamanho e SHA-256.
12. Resultado do teste de inicialização no Windows.
13. Pendências não bloqueantes, caso existam.

## INSTRUÇÃO FINAL ABSOLUTA

**NÃO PARE NA METADE DA MATRIZ.**

**NÃO DECLARE O TRABALHO CONCLUÍDO ENQUANTO RESTAREM REQUISITOS FUNCIONAIS IMPLEMENTÁVEIS SEM VALIDAÇÃO.**

**NÃO GERE A VERSÃO 0.8_BETA ANTES DA AUDITORIA FINAL.**

Você deve continuar do estado atual do repositório, percorrer todos os registros desde `BETA-0005` até `EXE-0269`, corrigir os problemas, implementar as funcionalidades restantes, executar testes e preparar a versão final.

Se uma sessão atingir o limite, registre o handoff e continue na execução seguinte disponível.

**O resultado esperado é o Bedrock UI Studio 0.8_beta completo, com executável Windows x64 real, e não apenas uma matriz de requisitos preenchida.**