Pelas imagens que você enviou, entendi a mudança de direção: você quer que o Bedrock UI Studio deixe de parecer uma coleção de painéis e botões e passe a funcionar como um editor visual profissional, inspirado na organização do Blockbench e nas ferramentas de criação do Photoshop.

O que vale aproveitar do Blockbench é a estrutura: barra de menus, ferramentas contextuais, viewport central, painéis encaixáveis, modos de edição e uma timeline integrada. Essas características também aparecem na documentação oficial do Blockbench.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://blockbench.net\&sz=32)

Blockbench Wiki



Já o Ore UI deve orientar a identidade visual: hierarquia clara, controles de aparência consistente, boa legibilidade, estados de interação e adaptação a diferentes tamanhos de tela.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://minecraft.wiki\&sz=32)

Minecraft Wiki



### A organização que eu recomendo

Arquivo · Editar · Exibir · Ferramentas · Ajuda

RECURSOS

VISUAL · DIVIDIDO · JSON · ANIMAÇÕES

Prévia da JSON UI

Botão desenhado no viewport

INSPECTOR

Size

Offset

Alpha

Hierarquia

Timeline recolhível no modo Animações

Esquema conceitual da organização, não uma captura do aplicativo.

A prioridade dessa reformulação deve permanecer registrada no projeto até que ela seja implementada e validada, inclusive se você enviar outros complementos depois. Só não dá para garantir que instruções futuras jamais possam alterar essa prioridade: a forma correta é exigir uma mudança explícita de prioridade na matriz do projeto.

## Prompt para o Codex — reformulação prioritária do Studio

# CODEX — PRIORIDADE MÁXIMA DA 0.8 BETA: REFORMULAÇÃO COMPLETA DO WORKSPACE, FERRAMENTAS VISUAIS E OTIMIZAÇÃO DO IN GAME

## ORDEM PRINCIPAL

Continue o Bedrock UI Studio exatamente do estado atual do repositório.

**A PRIORIDADE MÁXIMA A PARTIR DE AGORA É REORGANIZAR COMPLETAMENTE O LAYOUT DO APLICATIVO E CORRIGIR A PERFORMANCE DO PREVIEW IN GAME.**

Essa prioridade deve permanecer ativa no `V0.8_REQUIREMENTS`, `V0.8_PROGRESS` e `V0.8_HANDOFF` até os critérios de aceitação deste módulo serem satisfeitos.

Se eu enviar outros complementos posteriormente, registre-os na matriz sem abandonar esta implementação. Só altere a prioridade quando eu solicitar explicitamente outra ordem de desenvolvimento.

Não reinicie o projeto.

Não descarte o que já funciona.

Não gere a release 0.8 Beta antes de concluir e validar a matriz integral de requisitos.

## 1. REFERÊNCIAS VISUAIS OBRIGATÓRIAS

Utilize as capturas fornecidas do Blockbench como referência de organização e fluxo de trabalho.

Referências:

- [https://blockbench.net/](https://blockbench.net/)
- [https://blockbench.net/wiki/guides/blockbench-overview-tips/](https://blockbench.net/wiki/guides/blockbench-overview-tips/)
- [https://minecraft.wiki/w/Ore_UI](https://minecraft.wiki/w/Ore_UI)
- [https://microsoft.github.io/monaco-editor/](https://microsoft.github.io/monaco-editor/)
- [https://github.com/microsoft/monaco-editor](https://github.com/microsoft/monaco-editor)

### Objetivo de design

Quero a estrutura e a praticidade de um editor profissional, semelhante a Blockbench, Photoshop e editores gráficos modernos.

Quero a identidade visual inspirada no Minecraft Ore UI:

- Interface escura e elegante.
- Verde Minecraft usado moderadamente.
- Hierarquia visual clara.
- Textos legíveis.
- Ícones consistentes.
- Estados de hover/seleção.
- Painéis bem delimitados.
- Espaçamentos consistentes.
- Transições discretas.
- Baixo consumo de GPU/CPU.

Não copie imagens, marcas, código ou componentes proprietários de outros aplicativos.

A inspiração é funcional e visual, não uma reprodução literal.

---

## 2. RECONSTRUIR A ORGANIZAÇÃO DO WORKSPACE

O layout atual possui botões demais, muitos textos, barras sobrepostas e informações distribuídas de maneira confusa.

Quero uma estrutura centralizada no preview.

### Barra superior

Organizar:

**Arquivo | Editar | Exibir | Ferramentas | Recursos | Ajuda**

Com menus suspensos e submenus funcionais.

Exemplo para Arquivo:

- Novo projeto.
- Nova UI.
- Abrir arquivo.
- Abrir pack.
- Abrir ZIP.
- Recentes.
- Salvar.
- Salvar como.
- Exportar.
- Fechar documento.
- Configurações do projeto.

### Barra de ferramentas

Logo abaixo, uma barra contextual com ícones para as ações principais.

Exemplo:

- Selecionar.
- Mover.
- Redimensionar.
- Adicionar painel.
- Adicionar imagem.
- Adicionar texto.
- Adicionar botão.
- Adicionar Grid.
- Alinhamento.
- Snap.
- Undo/Redo.

As ferramentas devem variar conforme o modo ativo.

Não deixar todas as opções permanentemente visíveis.

### Painel esquerdo

Organizar em abas ou áreas recolhíveis:

- Hierarquia.
- Arquivos.
- Recursos.
- Texturas.
- Presets.
- Animações, quando o modo permitir.

### Painel direito

Organizar:

- Inspector.
- Propriedades.
- Origem e herança.
- Variáveis.
- Bindings.
- Eventos.
- Referências.
- Animações.

### Área central

Prioridade máxima para o preview da UI.

O preview precisa ter espaço suficiente e não pode ficar esmagado entre várias barras horizontais.

### Área inferior

Usar somente quando necessário para:

- Timeline.
- Console.
- Diagnósticos.
- Logs.
- Resultados de busca.
- Dependências.

Todas as regiões devem ser recolhíveis e redimensionáveis.

---

## 3. MENOS TEXTO, MAIS ÍCONES COM TOOLTIPS

Quero reduzir a quantidade de botões com textos longos.

Ações frequentes devem usar ícones claros e consistentes.

Exemplos:

- Pasta: abrir.
- Disquete: salvar.
- Imagem: adicionar textura.
- Cursor: selecionar.
- Quadrado: desenhar painel.
- Letra T: label.
- Play: simulação.
- Controle: In Game.
- Tela cheia: maximizar.
- Engrenagem: configurações.

### Hover

Ao passar o mouse sobre o ícone, mostrar um tooltip com:

- Nome traduzido.
- Descrição curta.
- Atalho.
- Estado atual quando relevante.

Os textos devem vir do sistema de localização do aplicativo.

Não depender somente do ícone para acessibilidade.

Oferecer modo opcional de exibir rótulos.

Os ícones devem ter tamanho de clique confortável e contraste adequado.

### Menus de contexto

A maior parte das ações específicas de um controle deve estar disponível por botão direito.

Exemplos:

- Adicionar filho.
- Criar tooltip.
- Criar animação.
- Adicionar binding.
- Adicionar condição.
- Encontrar referências.
- Ir para definição.
- Duplicar.
- Copiar.
- Colar.
- Agrupar.
- Reorganizar.
- Desagrupar.
- Excluir.

Menus de contexto devem ser sensíveis ao tipo de controle selecionado.

---

## 4. TELA INICIAL SEMELHANTE A UM EDITOR PROFISSIONAL

Ao iniciar o aplicativo sem documento aberto, mostrar uma Home Screen.

### Conteúdo

**Criar novo**

- UI vazia.
- HUD.
- Screen.
- Action Form.
- Projeto a partir de template.
- Projeto a partir de pack.

**Recentes**

Mostrar arquivos e projetos recentes em cartões com:

- Nome.
- Caminho.
- Tipo.
- Data da última abertura.
- Miniatura quando disponível.

**Recursos**

- Gerenciador vanilla.
- Importar texturas.
- Gerenciar packs.
- Bedrock Wiki.

**Aprender**

- Tutorial.
- Documentação.
- Exemplos.
- Atalhos.

Permitir lista ou grade e busca de projetos recentes.

Não carregar milhares de arquivos para montar a tela inicial.

Criar uma experiência de abertura rápida, leve e organizada.

---

## 5. FERRAMENTAS DE DESENHO VISUAL PELO MOUSE

**ESTE É UM DOS REQUISITOS MAIS IMPORTANTES.**

Os presets não devem depender apenas de clicar num botão que insere um elemento num lugar aleatório.

Quero trabalhar como num editor de imagens.

### Exemplo: criar botão

1. Seleciono a ferramenta Botão.
2. Clico no preview.
3. Arrasto o mouse.
4. Surge uma prévia do retângulo.
5. Solto o botão do mouse.
6. O Studio cria um botão no tamanho e na posição desenhados.

A mesma experiência deve funcionar para:

- Panel.
- Image.
- Label.
- Button.
- Toggle.
- Checkbox.
- Radio.
- Input.
- Scroll View.
- Grid.
- Stack Panel.
- Outros presets compatíveis.

### Cálculo correto

O arraste deve determinar:

- Posição.
- Offset.
- Size.
- Anchors compatíveis.
- Contêiner pai.
- Coordenadas locais do pai.
- Geometria inicial.

Se o usuário desenhar da direita para a esquerda ou de baixo para cima, normalizar o retângulo sem gerar dimensões inválidas.

Mostrar largura e altura durante o desenho.

Aplicar snap às guias e elementos próximos.

Permitir desativar o snap com modificador configurável.

### Hierarquia automática

**Se já houver um elemento selecionado antes de escolher a ferramenta, ele será o pai do novo controle quando estruturalmente compatível.**

O elemento criado deve:

- Entrar em `controls` do pai correto.
- Utilizar coordenadas relativas ao pai.
- Respeitar tamanho, escala, clipping e visibilidade herdados.
- Acompanhar os deslocamentos do pai.
- Preservar a hierarquia válida.

Se o pai não aceitar filhos ou a estrutura for incompatível, oferecer um destino adequado e explicar a razão.

### Grid / Stack Panel

Se o usuário desenhar dentro de um Grid ou Stack Panel, utilizar as regras desse layout.

Não gravar offsets absolutos que destruam a organização automática.

Preservar a edição interna por duplo clique e a reorganização por arraste.

### Depois de desenhar

Abrir o Inspector do novo elemento.

Permitir continuar desenhando outro elemento ou retornar automaticamente à seleção conforme a preferência configurada.

### Presets com dependências

Todo preset criado por desenho deve carregar as dependências válidas e não apenas criar um retângulo no preview.

---

## 6. BARRA COM FERRAMENTAS AGRUPADAS

Em vez de dezenas de botões separados, usar grupos.

Exemplo:

**Seleção**

- Selecionar.
- Seleção por área.
- Mover.
- Redimensionar.

**Controles**

- Panel.
- Image.
- Label.
- Button.
- Input.

**Layouts**

- Grid.
- Stack Panel.
- Scroll View.
- Group.

**Interações**

- Tooltip.
- Toggle.
- Checkbox.
- Binding.
- Condição.

**Animações**

- Adicionar animação.
- Auto-key.
- Timeline.
- Eventos.

**Recursos**

- Texturas.
- Fontes.
- LANG.
- Arquivos.

Permitir abrir grupos através de menus flutuantes.

Manter os instrumentos mais usados acessíveis na parte superior.

Adicionar personalização da barra, incluindo favoritos e atalhos.

---

## 7. CONTROLES DO PREVIEW POR ÍCONES

No canto superior direito da área do preview, oferecer uma pequena barra com aproximadamente cinco ferramentas principais.

Sugestão:

1. Alternar In Game.
2. Maximizar preview.
3. Abrir em janela separada.
4. Ajustar enquadramento/zoom.
5. Abrir opções de simulação.

Ícones adicionais devem aparecer contextualmente, sem congestionar a barra.

### Preview e In Game

O usuário deve poder:

- Abrir o In Game no mesmo espaço do preview.
- Abrir em janela separada.
- Maximizar.
- Colocar em tela cheia.
- Alternar entre edição e simulação.
- Comparar preview visual e In Game.
- Redimensionar sem perder estado.
- Fechar In Game sem fechar o projeto.

A janela separada precisa reutilizar os recursos do projeto de forma eficiente.

Não criar múltiplos motores independentes consumindo CPU desnecessariamente.

### Integração com modos

Manter:

**Visual | Dividido | JSON | Animações**

Sempre na mesma região principal.

Não mover essa navegação arbitrariamente ao trocar de modo.

Dentro de Animações, permitir submodos:

**Preview | Dividido | JSON | Keyframes**

Preservar os mesmos controles de visualização e alinhamento.

---

## 8. IN GAME — OTIMIZAÇÃO PRIORITÁRIA

**ESTE É UM BLOQUEADOR DA NOVA INTERFACE.**

O In Game está pesado e apresenta tremor, flicker e travamentos.

O problema piora em determinadas interfaces com input/edit box.

### Diagnóstico

Perfilar:

- CPU.
- GPU.
- Memória.
- Eventos de input.
- Atualizações de estado.
- Reatividade.
- Layout.
- Fontes.
- Texturas.
- Listeners.
- Renderizações por frame.
- Bindings.
- Coleções.
- Animações.

### Inputs

Investigue se o campo de texto provoca:

- Reprocessamento completo do JSON por tecla.
- Reconstrução da árvore.
- Ciclos de atualização.
- Recriação de foco.
- Perda de seleção.
- Medições de texto excessivas.
- Recriação do DOM/canvas.
- Atualizações de bindings repetidas.

Corrija a causa raiz.

### Estratégia desejada

- Estado de input separado da árvore estrutural.
- Atualização localizada por dependência.
- Cache de layout.
- Cache de texturas.
- Cache de medição de texto.
- Renderização apenas quando necessário.
- Eventos desacoplados.
- Listeners corretamente descartados.
- Layout estável.
- Diferenciação entre atualização visual e atualização estrutural.
- Nenhum parser completo a cada tecla.

A digitação deve continuar responsiva.

Não introduza debounce que faça caracteres desaparecerem ou gere estado atrasado em ações críticas.

### Tremor

Corrija:

- Arredondamentos inconsistentes.
- Transformações acumuladas.
- Escala variável.
- Recriação de elementos.
- Oscilação do tamanho efetivo.
- Fontes/texturas carregadas repetidamente.
- Render loops concorrentes.
- Posições dependentes de medição instável.

Um elemento estático precisa ficar geometricamente estável entre frames.

### Critério de teste

Abrir uma UI com campo de texto, digitar continuamente, mover o cursor e redimensionar o viewport.

Comparar desempenho com e sem In Game.

Registrar tempos de frame e quantidade de atualizações.

Não declarar que melhorou sem medir.

---

## 9. MONACO EDITOR MAIS LEVE E INTEGRADO

Utilize o Monaco Editor como mecanismo principal para edição de código, onde apropriado.

Referência:

[https://microsoft.github.io/monaco-editor/](https://microsoft.github.io/monaco-editor/)

Não introduza vários editores Monaco independentes sem necessidade.

### Otimização

- Carregamento sob demanda.
- Reutilização de modelos por arquivo.
- URIs estáveis.
- Descarte correto de modelos e instâncias.
- Dispose de listeners.
- Gerenciamento adequado de workers.
- Minimap opcional e desligado por padrão.
- Desativação de recursos caros quando desnecessários.
- Tokenização e validação eficientes.
- Diagnósticos incrementais.
- Não remontar o editor ao alternar Visual/Dividido/JSON.
- Preservar cursor, scroll, seleção, undo e foco.

### Funcionalidades

Integrar ao Monaco:

- Autocomplete contextual de JSON UI.
- Properties válidas.
- Valores e enums.
- Bindings.
- Variáveis.
- Templates.
- Animations.
- Texturas.
- Namespaces.
- Definições.
- Ctrl + clique.
- Find References.
- Rename Symbol.
- Erros reais.
- Quick Fix.
- Formatação.
- Documentação da Bedrock Wiki.

### Navegação em referências

Para:

`elemento@namespace.image`

Implementar:

- Ctrl + clique em `elemento`: localizar usos da instância/alias, conforme seu escopo.
- Ctrl + clique em `namespace`: abrir declaração correspondente.
- Ctrl + clique em `image`: abrir definição original.
- Ctrl + clique na declaração original de `image`: encontrar referências inversas.
- Exibir resultados com arquivo, linha, coluna e contexto.
- Histórico Voltar/Avançar.

O índice deve ser estrutural e incremental.

Não fazer busca global ingênua por strings iguais.

---

## 10. SIMULADOR VISUAL DE INVENTÁRIO E SLOTS

Quero um simulador mais intuitivo.

Quando abrir uma UI que realmente possui inventário, slots ou coleções de itens, disponibilizar um ícone contextual próximo dos controles do preview:

**Inventário / Itens**

Ao clicar, abrir um painel lateral com itens pesquisáveis.

### Biblioteca de itens

Mostrar:

- Ícone.
- Nome localizado por LANG.
- Identificador.
- Categoria.
- Quantidade simulada.
- Estados e metadados compatíveis.

Não depender de nomes fixos escritos no código.

Usar os recursos disponíveis na versão selecionada e nos packs importados.

### Arrastar itens

Permitir arrastar um item do painel lateral até um slot do preview.

O Studio deve:

1. Identificar o slot.
2. Identificar o binding/coleção correspondente.
3. Criar ou atualizar um item de cenário.
4. Renderizar o ícone no slot.
5. Exibir quantidade e estados quando aplicáveis.
6. Usar o tooltip do slot, quando disponível.
7. Preservar o JSON original.

O arraste modifica a **simulação** por padrão, não a coleção real do jogo.

Se o usuário quiser alterar uma propriedade real do slot, oferecer a opção específica de edição de definição.

### Estados do slot

Permitir testar:

- Vazio.
- Item normal.
- Quantidade diferente.
- Selecionado.
- Hover.
- Item com nome localizado.
- Estados visuais realmente disponíveis.

Não inventar componentes ou atributos que a versão não suporta.

---

## 11. REORGANIZAÇÃO DAS ANIMAÇÕES

O modo Animações deve seguir a mesma organização visual do editor.

### Layout

- Lista de animações à esquerda.
- Preview no centro.
- Inspector à direita.
- Timeline embaixo.
- Barra superior com ferramentas contextuais.

### Interações

- Auto-key pelo preview.
- Playhead.
- Keyframes por propriedade.
- Loop.
- Eventos.
- Snap.
- Easing.
- Undo/Redo.
- Menus por botão direito.
- Play/Pause em botão único.
- Espaço para alternar reprodução.

Não deixar o editor de variáveis ou UI Defs sobreposto à timeline.

Não mudar o layout inteiro de maneira inesperada ao entrar no modo Animações.

Apenas reorganizar os painéis necessários.

### Reutilização

Usar o mesmo motor de seleção, geometria, snapping, atalhos e histórico do editor visual comum.

Não criar um segundo sistema de layout divergente.

---

## 12. JANELAS E PAINÉIS PROFISSIONAIS

Permitir:

- Arrastar janelas pela barra de título.
- Redimensionar.
- Recolher.
- Expandir.
- Encaixar.
- Desencaixar quando apropriado.
- Restaurar posição.
- Salvar layout por workspace.
- Restaurar layout padrão.

### Workspace

Oferecer perfis:

- Edição.
- Animações.
- JSON.
- Simulação.
- Recursos.

Permitir personalizar a disposição dos painéis.

Não permitir que uma janela fique permanentemente fora da área acessível.

Evitar botões de recolher sobrepostos aos demais controles.

Não utilizar dezenas de painéis fixos que reduzam o espaço central.

---

## 13. OTIMIZAR O ELECTRON

Reduzir:

- Tempo de inicialização.
- Consumo de RAM.
- Processos desnecessários.
- Listeners duplicados.
- Renderizações desnecessárias.
- Recarregamentos de resources.
- Trabalho síncrono pesado.
- Comunicação IPC excessiva.
- Janelas e webviews criadas sem necessidade.

### Arquitetura

Investigue se o Studio está reconstruindo previews ou painéis excessivamente.

Use:

- Lazy loading.
- Memoização.
- Caches limitados.
- Virtualização.
- Workers apropriados.
- Índices incrementais.
- Reutilização de modelos.
- Liberação de recursos.
- Atualização localizada.

Não desative isolamento ou proteções de segurança do Electron para obter ganho artificial de desempenho.

Não execute scripts arbitrários de add-ons no processo principal.

### Medidas

Compare antes/depois:

- Inicialização.
- Memória inicial.
- Memória com pack grande.
- Consumo com In Game.
- Troca de abas.
- Digitação em input.
- Arraste de controles.
- Reprodução de animação.

Registre resultados reais.

---

## 14. TUTORIAL AUTOMÁTICO NA PRIMEIRA INSTALAÇÃO

Na primeira execução do Studio, iniciar um onboarding guiado.

Não obrigar o usuário a escolher entre Básico, Intermediário e Avançado logo de início.

Quero um tutorial inicial único explicando o essencial.

### Fluxo

1. Escolha de idioma.
2. Boas-vindas.
3. Visão geral do workspace.
4. Como abrir/criar UI.
5. Como navegar pelas ferramentas.
6. Como desenhar um controle no preview.
7. Como selecionar e editar.
8. Como usar Inspector.
9. Como salvar/exportar.
10. Como acessar ajuda e documentação.

### Instalação dos Bedrock Samples

Durante o tutorial inicial, oferecer a instalação dos recursos vanilla necessários.

O assistente deve:

- Mostrar a versão.
- Explicar o download.
- Mostrar origem dos arquivos.
- Solicitar confirmação quando necessário.
- Exibir progresso.
- Instalar no cache apropriado.
- Indexar arquivos.
- Permitir repetir em Configurações/Recursos.

Não redistribuir arquivos Mojang indevidamente.

Em modo offline, oferecer adiamento da instalação com explicação.

Não travar toda a primeira execução caso o download falhe.

### Tutorial aprofundado

Depois da introdução, a área de Ajuda deve conter módulos:

- Básico.
- Intermediário.
- Avançado.

Com exercícios seguros, sem modificar projetos reais.

Permitir reiniciar o tutorial inicial pela Ajuda.

Não tornar a escolha de nível uma etapa obrigatória do onboarding.

---

## 15. ÍCONES, LANG E ACESSIBILIDADE

Todos os textos da aplicação devem vir do sistema de internacionalização.

As ferramentas precisam ter:

- Nome em pt-BR/en.
- Tooltip.
- Descrição.
- Atalho.
- Estado ativo/inativo.
- Indicador de recurso indisponível.

Usar ícones de uma biblioteca consistente.

Evitar botões invisíveis sobre fundos semelhantes.

Permitir uso por teclado.

Preservar foco ao trocar painéis.

Adicionar navegação acessível para elementos principais.

Os atalhos devem ser configuráveis, especialmente aqueles que podem conflitar com Monaco ou ações do preview.

---

## 16. COMPATIBILIDADE COM TODOS OS MÓDULOS EXISTENTES

A nova interface não pode quebrar:

- Importação de JSON.
- Importação de ZIP.
- Resource Packs.
- Behavior Packs.
- Explorer.
- Hierarquia.
- Inspector.
- Screen Contents.
- Contextos por binding.
- Factories.
- Templates.
- Collections.
- Presets.
- Variáveis.
- UI Defs.
- LANG.
- Animações.
- In Game.
- Texturas.
- 9-slice.
- HUD.
- Bossbar.
- Raid Bar.
- Inventory.
- Chat.
- Server Forms.
- Edição contextual.
- Navegação de namespaces.
- Referências inversas.
- Undo/Redo.
- Salvamento.
- Exportação.

Não alterar o significado do JSON para adaptar o projeto ao novo layout.

**A reformulação é da experiência do editor, preservando e aprimorando seu mecanismo de edição real.**

---

## 17. TESTES DE ACEITAÇÃO DA NOVA INTERFACE

### Teste A — Home Screen

Abrir o aplicativo sem arquivo.

Verificar recentes, criação de UI, importação e navegação.

### Teste B — Ferramenta de desenho

Selecionar Panel.

Clicar e arrastar no preview.

Confirmar tamanho e offset corretos no JSON.

### Teste C — Parenting

Selecionar um painel.

Desenhar um botão.

Confirmar que o botão foi criado como filho e responde às transformações do painel.

### Teste D — Grid

Entrar no Grid por duplo clique e reorganizar um filho sem tirá-lo do contêiner.

### Teste E — In Game

Alternar entre embutido e janela separada sem reiniciar a simulação nem perder dados.

### Teste F — Input

Digitar continuamente em campo de texto.

Verificar FPS, tempo de frame e ausência de travamento.

### Teste G — Monaco

Alternar abas e modos.

Confirmar preservação de cursor, scroll, seleção e undo.

### Teste H — Ctrl + clique

Navegar referência → definição → todas as referências → voltar.

### Teste I — Itens

Arrastar um item para slot simulado e verificar o tooltip.

### Teste J — Animações

Criar keyframe modificando um controle no preview.

### Teste K — Painéis

Recolher, expandir, redimensionar, desencaixar e restaurar layout.

### Teste L — Primeiro uso

Testar onboarding, idioma e instalação dos Samples.

### Teste M — Performance

Comparar a versão anterior com a reformulada utilizando o mesmo pack e cenário.

### Teste N — Exportação

Criar uma UI usando ferramentas visuais, salvar, exportar e reabrir.

A estrutura JSON deve ser válida e equivalente à edição feita no preview.

---

## 18. ATUALIZAR A MATRIZ E PRESERVAR A PRIORIDADE

Registre esta tarefa como:

**P0 — WORKSPACE REDESIGN + IN GAME PERFORMANCE**

Nos arquivos:

- `V0.8_REQUIREMENTS.md`
- `V0.8_PROGRESS.md`
- `V0.8_TEST_RESULTS.md`
- `V0.8_HANDOFF.md`

A prioridade P0 continua ativa até a conclusão dos critérios desta especificação.

Se surgirem novos requisitos, registre-os sem abandonar esta tarefa, salvo quando houver uma instrução explícita de repriorização ou um bloqueador crítico que exija intervenção imediata.

### Execução

1. Auditar layout atual.
2. Medir desempenho.
3. Implementar arquitetura do workspace.
4. Criar barras e menus organizados.
5. Criar ferramentas de desenho.
6. Integrar preview/In Game.
7. Corrigir performance.
8. Integrar Monaco.
9. Criar Home Screen.
10. Reformular animações.
11. Integrar simulador de itens.
12. Implementar onboarding.
13. Executar regressão.
14. Atualizar matriz.
15. Continuar demais requisitos da 0.8 Beta.

Não encerre o trabalho após produzir apenas mocks ou documentação.

---

## 19. ENTREGA DESTA ETAPA

Apresente:

- Capturas reais da interface reformulada.
- Comparação antes/depois.
- Novas ferramentas de desenho.
- Organização dos painéis.
- Integração do Monaco.
- Funcionamento do In Game.
- Métricas de desempenho.
- Testes de input.
- Testes de criação de controles.
- Testes de animação.
- Resultados de regressão.
- Pendências, se houver.

Depois continue o restante da matriz da versão 0.8 Beta.

Não gere a release final antes da conclusão e validação do escopo total solicitado.

## REGRA FINAL ABSOLUTA

**QUERO O BEDROCK UI STUDIO COM A EXPERIÊNCIA DE UM EDITOR VISUAL PROFISSIONAL.**

Menos botões espalhados.

Menos texto desnecessário.

Mais ícones organizados.

Mais ferramentas contextuais.

Mais ações por botão direito.

Mais espaço para o preview.

Ferramentas de criação por clicar e arrastar.

Inspector intuitivo.

Animações integradas.

Monaco fluido.

In Game leve e sem tremor.

Painéis configuráveis.

Home Screen com arquivos recentes.

Tutorial inicial automático.

Estilo inspirado no Ore UI.

**PRIMEIRO CORRIJA E REORGANIZE O WORKSPACE E OTIMIZE O IN GAME. DEPOIS CONTINUE OS OUTROS REQUISITOS DA 0.8 BETA, PRESERVANDO TODOS OS SISTEMAS EXISTENTES.**

Uma decisão importante que acrescentei: o simulador de itens deve alterar os dados de cenário, não o JSON real por padrão. Assim, você poderá arrastar espadas, blocos ou outros itens para os slots e testar o comportamento visual sem estragar os bindings do inventário.

Também coloquei a otimização da digitação em `input` como teste obrigatório. Se o In Game continuar reconstruindo a tela a cada tecla, uma interface bonita não resolverá o problema principal de desempenho.