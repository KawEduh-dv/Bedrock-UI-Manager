# CODEX — CONTINUAR BEDROCK UI STUDIO E ENTREGAR O EXECUTÁVEL BETA OBRIGATORIAMENTE

## INSTRUÇÃO PRINCIPAL

A tarefa anterior foi executada parcialmente, mas você encerrou duas etapas sem gerar o `.exe` solicitado.

**Nesta execução, não quero apenas análise, testes unitários ou uma lista de funcionalidades pendentes. Quero implementação efetiva e um executável Windows x64 gerado.**

Continue do estado atual do repositório, preservando todo o trabalho anterior.

O anexo **BEDROCK UI STUDIO — BETA FINAL** continua sendo a especificação funcional completa. Não o reescreva nem o trate como uma nova tarefa. Consulte-o e concentre-se nos itens ainda não concluídos.

## 1. GERAR UM BUILD ANTES DE CONTINUAR

**Esta é sua primeira entrega obrigatória.**

1. Inspecione o sistema de build do projeto.
2. Verifique alterações não commitadas.
3. Execute o build de produção Windows x64.
4. Gere um `.exe` real, preferencialmente portátil.
5. Confirme que o arquivo existe e possui tamanho válido.
6. Calcule o SHA-256.
7. Teste sua inicialização no Windows, se houver ambiente disponível.

Coloque em:

`artifacts/personal-beta/windows/`

Nome sugerido:

`Bedrock-UI-Studio-v0.7.14-beta.2-test-windows-x64.exe`

Utilize a versão real encontrada no projeto, caso tenha sido atualizada.

Se não conseguir gerar o executável no ambiente atual, configure e execute um workflow Windows no GitHub Actions, se tiver acesso e permissão, e obtenha o artefato.

**Não adie novamente a geração do `.exe` até terminar todas as funcionalidades.**

Se houver erro de compilação, corrija o bloqueador de build imediatamente.

Não produza um arquivo fictício.

## 2. CORRIGIR OS BUGS VISÍVEIS NAS CAPTURAS

### A. Variáveis e UI Defs

O painel **Variáveis e Definições** está permanecendo visível até no workspace de Animações.

Corrija o ciclo de vida dos painéis.

- `_ui_defs.json` deve abrir seu próprio editor visual de registros.
- `_global_variables.json` deve abrir seu gerenciador visual de variáveis.
- Nenhum dos dois deve mostrar um preview Minecraft vazio.
- Ao trocar de arquivo, o workspace deve mudar corretamente.
- Ao fechar o documento, seus painéis exclusivos devem desaparecer.
- Ao entrar em Animações, não deve permanecer o gerenciador de UI Defs.
- O modo Animações não deve estar disponível para documentos que não possuem uma UI animável.

### B. Botões de recolhimento

Os pequenos botões para abrir e fechar os painéis aparecem sobrepostos ou mal posicionados nos prints.

Corrija alinhamento, hitboxes, dimensões, z-index e posicionamento responsivo.

Eles devem permanecer discretos, clicáveis e visíveis, sem cobrir outros botões ou a timeline.

### C. Texturas esticadas e borradas

O botão **Criar algo novo** apresenta textura deformada.

Corrija a geometria da imagem e sua renderização:

- Preservar proporção em imagens comuns quando configurado.
- Centralizar imagens quadradas em controles retangulares no modo proporcional.
- Implementar corretamente 9-slice quando definido.
- Evitar filtragem borrada inadequada para pixel art.
- Preservar o tamanho do controle independentemente da dimensão desenhada da textura.

Uma textura ausente deve produzir diagnóstico correto, não renderização imprevisível.

### D. Avisos incorretos

Revise as linhas amarelas no JSON, incluindo arrays de `size`, para não marcar sintaxe válida como problemática.

Separe:

- Erro real.
- Aviso comprovado.
- Limitação do preview.
- Informação.

Não elimine avisos reais apenas para limpar a interface.

### E. Legibilidade e organização

Revise contraste de textos, tamanho dos controles, campos, barras e áreas recolhíveis.

Evite texto verde-claro em superfícies claras e botões quase ilegíveis.

Preserve seleção, foco e posição da rolagem.

## 3. TERMINAR AS FUNÇÕES JÁ INICIADAS

O Codex informou anteriormente que implementou parcialmente:

- Auto-key.
- Criação de animação.
- Aba Animações.
- Play/Pause.
- Tratamento de Variáveis/UI Defs.
- Autocomplete contextual.

**Não recrie esses sistemas. Termine-os e teste-os visualmente.**

### Animações

Quero:

- Aba principal Animações.
- Preview, Dividido, JSON e Keyframes dentro dela.
- Timeline editável.
- Playhead arrastável.
- Auto-key real.
- Criar keyframe ao alterar um controle no tempo selecionado.
- Editor de criação com nome, tipo, duração, eventos e loop.
- Um único botão alternável Reproduzir/Pausar.
- Espaço para reproduzir/pausar.
- Menus de contexto nos keyframes e canais.
- Reprodução sincronizada com o preview.
- Modos loop, uma vez e parar no último frame.
- Investigação do problema com `play_event: "screen.enter"`.
- Exportação de animações válidas, sem propriedades inventadas.

**Teste principal:** selecionar um botão, posicionar o playhead em `0,05 s`, arrastar o botão no preview e verificar se o keyframe correspondente é criado e salvo sem modificar o layout base.

### Edição rápida

Implementar:

- Ctrl+Shift+arraste horizontal para modificar alpha.
- Arraste sobre controle numérico para modificar valores.
- Undo/Redo por gesto.
- Suporte a auto-key em modo Animações.

## 4. CONCLUIR AS FUNÇÕES AINDA PENDENTES DO ANEXO

Use a documentação:

https://wiki.bedrock.dev/json-ui/json-ui-documentation

E compare com Bedrock Samples.

Priorize estas funcionalidades pendentes:

**Tooltips:** adicionar painel hover por menu de contexto e Inspector, com texto, textura, estilo e dependências válidas.

**Conexões:** configurar ações e vínculos entre botões, toggles, checkboxes, inputs, animações e propriedades, apenas quando representáveis em JSON UI ou identificadas como simulação.

**HUD:** visualizar bossbar, nível de experiência e controles dinâmicos pelos bindings reais.

**Pocket:** resolver a variante adequada através das referências e condições efetivas, não apenas mudar a resolução.

**Slots dinâmicos:** editar templates, estados, texturas e itens específicos por índice quando houver mecanismo compatível, preservando as coleções.

**Grid e Stack Panel:** duplo clique para editar filhos e arrastar para reorganizar sem desagrupar.

**Chat e Server Forms:** permitir editar controles internos, templates e definições de origem.

**Texturas:** importar pastas recursivamente e reconhecer recursos 9-slice associados.

**Inspector:** editar `size`, `offset`, `layer`, `alpha`, `controls`, `anims` e propriedades válidas, incluindo adicionar/remover overrides.

**Scroll e labels:** facilitar alinhamento de texto e criação de área rolável com clipping correto.

**Presets:** adicionar close button válido e resolver automaticamente dependências dos controles fornecidos.

**Fidelidade:** corrigir close button da bigorna, geometria percentual, flicker e renderização do Inventory.

Investigue fechamento automático de UI por tempo, mas só implemente como recurso nativo se houver suporte comprovado de JSON UI. Não confunda ocultar um painel com fechar uma Screen.

## 5. TESTAR O APLICATIVO EXECUTÁVEL, NÃO APENAS FUNÇÕES ISOLADAS

Os 234 testes unitários e quatro testes de interface relatados anteriormente não comprovam que o aplicativo está pronto.

Execute testes reais de interação com a versão compilada, conforme os recursos do ambiente.

Casos mínimos:

1. Abrir Anvil e Anvil Pocket.
2. Selecionar vários slots e movê-los.
3. Redimensionar o preview.
4. Abrir Inventory e HUD.
5. Simular bossbar.
6. Abrir Chat.
7. Abrir Server Form.
8. Adicionar tooltip.
9. Configurar uma ação de botão.
10. Criar animação por auto-key.
11. Salvar e reabrir a animação.
12. Editar uma variável.
13. Abrir e fechar UI Defs.
14. Trocar de documento sem painéis persistentes indevidos.
15. Importar pasta de texturas.
16. Verificar uma imagem com e sem 9-slice.
17. Exportar e reabrir JSON UI.
18. Confirmar que os menus não congelam.

Use testes de regressão para impedir que essas correções quebrem o restante.

Não afirme ter testado no Minecraft se não o executou.

## 6. GERAR NOVO EXECUTÁVEL DEPOIS DAS CORREÇÕES

Após concluir a implementação possível nesta execução:

1. Rodar testes.
2. Corrigir falhas de compilação.
3. Gerar novo `.exe` Windows x64.
4. Garantir que os recursos e traduções estejam incluídos.
5. Testar inicialização real, se possível.
6. Calcular SHA-256.
7. Preparar notas da beta.
8. Registrar limitações restantes.

Nomear o novo arquivo com a versão efetiva atualizada.

Manter o código-fonte privado.

Não publicar uma release automaticamente sem autorização.

**O build final deve acontecer mesmo que permaneçam funcionalidades não bloqueantes pendentes, desde que o executável seja seguro para teste e seus limites sejam documentados.**

Se houver bloqueador real que impeça até o build de teste, apresente o erro concreto e o arquivo responsável — não apenas diga que a tarefa é muito extensa.

## 7. EVITAR CONSUMO INÚTIL DE TOKENS

Não reescreva a especificação inteira.

Não produza relatórios longos durante a implementação.

Não implemente novamente funções já existentes.

Use uma lista objetiva de pendências e atualize seu estado internamente.

Priorize alterações de código e testes sobre explicações.

Se a sessão estiver perto do limite, faça imediatamente:

- Salvar o estado coerente do trabalho.
- Executar o build possível.
- Registrar os bloqueadores.
- Informar o caminho do artefato.
- Registrar próximos passos técnicos exatos.

Não apresente a etapa como concluída se ela não estiver.

## ENTREGA OBRIGATÓRIA

Na resposta final, quero somente:

1. Funcionalidades realmente concluídas.
2. Bugs corrigidos.
3. Testes executados e resultados.
4. **Caminho exato do `.exe` gerado.**
5. Tamanho e SHA-256.
6. Se o `.exe` foi aberto e testado no Windows.
7. Pendências reais, se existirem.

**A condição principal desta execução é produzir um executável real, além de continuar implementando as melhorias. Não encerre novamente apenas com análise e uma lista de coisas faltando.**