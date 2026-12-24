A principal mudança que fiz foi transformar a ideia em uma especificação de um ambiente completo de desenvolvimento de interfaces para Minecraft Bedrock, e não apenas adicionar suporte a arquivos Ore UI.

O nome passa a ser Bedrock UI Manager, e a proposta fica assim:

- JSON UI: manter integralmente o editor, simulador e funcionalidades atuais.
- Ore UI: abrir, explorar, editar e visualizar arquivos HTML, CSS, JS e recursos de `hbui/`.
- Script API: reconhecer menus construídos em scripts, incluindo ActionForm, ModalForm, MessageForm, CustomForm e DDUI.
- RP + BP: descobrir automaticamente os packs relacionados, abrir os dois projetos juntos e relacionar código com interface.
- Preview integrado: visualizar as interfaces, testar interações, inspecionar dados e acompanhar alterações.
- Exportação: criar, importar, modificar, validar e exportar packs sem precisar fazer manualmente toda a configuração.
- Editor externo: abrir arquivos no VS Code ou outro editor configurado, sincronizando as alterações.

Também considerei o `doom-rp.mcpack` enviado como exemplo de estrutura real: ele contém `manifest.json`, `content.zipe` vazio, `hbui/gameplay.html`, arquivos JS/CSS e recursos de mídia. Isso é importante para o Codex testar o suporte a packs existentes, em vez de implementar apenas um modelo fictício.

Abaixo está o prompt consolidado, pronto para colar no Codex.

# MASTER PROMPT — Transformar Bedrock UI Studio em BEDROCK UI MANAGER

Você está trabalhando em um projeto existente chamado **Bedrock UI Studio**. Sua missão é evoluí-lo para uma ferramenta profissional chamada **Bedrock UI Manager**, transformando-o em um ambiente integrado para desenvolvimento, edição, visualização, depuração e exportação de interfaces do Minecraft Bedrock Edition.

**IMPORTANTE: NÃO RECRIE O PROJETO DO ZERO. NÃO SUBSTITUA FUNCIONALIDADES QUE JÁ EXISTEM.** Primeiro compreenda profundamente a arquitetura atual, depois integre os novos recursos à estrutura existente.

O resultado deve ser uma ferramenta que permita trabalhar com JSON UI, Ore UI (HBUI), Script API, DDUI e arquivos de Behavior Packs em um único ambiente, com uma experiência visual consistente.

---

# 1. MISSÃO E VISÃO DO PRODUTO

O Bedrock UI Manager deve ser um IDE especializado em interfaces do Minecraft Bedrock.

A proposta é eliminar a necessidade de alternar entre vários programas, editar arquivos manualmente, reiniciar o Minecraft constantemente e tentar descobrir sozinho como os diferentes sistemas de interface se comunicam.

O usuário deve conseguir:

1. Abrir um Resource Pack.
2. Detectar automaticamente seus Behavior Packs relacionados.
3. Explorar os arquivos dos dois projetos.
4. Identificar automaticamente os sistemas de interface utilizados.
5. Abrir um arquivo de script e visualizar os menus que ele cria.
6. Abrir arquivos Ore UI e visualizar suas interfaces.
7. Editar código e acompanhar as alterações visualmente.
8. Identificar relações entre scripts, interfaces e data stores.
9. Trabalhar com JSON UI e Ore UI no mesmo projeto.
10. Exportar o resultado para Minecraft sem precisar preparar os arquivos manualmente.

A experiência deve ser acessível tanto para desenvolvedores experientes quanto para pessoas que não dominam completamente programação.

**O aplicativo deve continuar sendo, antes de tudo, um editor visual de interfaces do Minecraft, não apenas um editor de código com uma árvore de arquivos.**

# 2. PRIMEIRA ETAPA: AUDITORIA COMPLETA DO PROJETO EXISTENTE

Antes de modificar qualquer coisa:

- Examine toda a estrutura do repositório.
- Identifique a stack, arquitetura, dependências e sistema de navegação.
- Identifique todas as funcionalidades atualmente implementadas.
- Localize o editor JSON UI, os sistemas de preview, os simuladores, os gerenciadores de arquivos, os bindings, as variáveis e as configurações.
- Identifique os formatos de projeto existentes.
- Verifique os testes e os possíveis problemas conhecidos.
- Identifique quais recursos podem ser reutilizados para implementar Ore UI e Script API.

Crie `DESIGN.md` explicando a arquitetura atual e como os novos módulos serão integrados.

Crie também um inventário das funcionalidades existentes para evitar regressões.

**Não pare após escrever o DESIGN.md. Continue a implementação.**

Regras:

- Mantenha a stack tecnológica atual.
- Não faça migração desnecessária de Electron para Tauri ou vice-versa.
- Não substitua bibliotecas que já funcionam sem justificativa.
- Preserve a identidade e os dados dos projetos antigos.
- Preserve o editor JSON UI e todos os seus recursos.
- Evite duplicar sistemas que já existem.
- Priorize módulos independentes, reutilizáveis e testáveis.

# 3. REBRANDING — BEDROCK UI MANAGER

Renomeie o produto de `Bedrock UI Studio` para `Bedrock UI Manager`.

Atualize:

- Nome da aplicação.
- Título da janela.
- Menu About.
- Tela inicial.
- Configurações.
- Informações do produto.
- Identificações visuais.
- Metadados e configurações de build.

Não altere identificadores internos de instalação, atualização ou armazenamento sem verificar os impactos.

## Migração

Projetos antigos precisam continuar funcionando.

Caso exista um formato próprio de projeto, implemente migração automática e reversível.

Novo formato sugerido:

```
{
  "version": 1,
  "name": "My Minecraft Project",
  "rpPaths": [],
  "bpPaths": [],
  "linkedPacks": [],
  "openFiles": [],
  "activeEditor": "json-ui",
  "previewMode": "json-ui",
  "previewRoute": null,
  "gameVersion": null,
  "externalEditor": null
}
```

Adapte o formato à arquitetura já existente, sem forçar a utilização dessa estrutura caso outra solução seja mais adequada.

# 4. WORKSPACE UNIFICADO — RESOURCE PACK + BEHAVIOR PACK

Este é um dos recursos mais importantes.

Quero trabalhar com RP e BP como partes de um único projeto.

## 4.1. Abertura inteligente

Quando o usuário abrir:

- Uma pasta de Resource Pack.
- Um arquivo `manifest.json`.
- Um `.mcpack`.
- Um `.mcaddon`.
- Uma pasta que contenha RP e BP.

O programa deverá identificar automaticamente a estrutura e procurar os packs relacionados.

## 4.2. Descoberta automática de Behavior Packs

Implemente um módulo independente chamado `PackLinker`.

A descoberta deve seguir esta prioridade:

**1. Dependências UUID**

Leia o `manifest.json` do RP e obtenha:

- `header.uuid`
- `dependencies[].uuid`
- `dependencies[].version`

Procure Behavior Packs cujo `header.uuid` corresponda às dependências.

**2. Diretórios próximos**

Procure na mesma pasta e em diretórios pais, com limite de profundidade configurável:

- `BP/`
- `behavior_pack/`
- `*_bp/`
- Pastas com nomes semelhantes.

**3. Diretórios de desenvolvimento**

Verifique os pares:

- `development_resource_packs/`
- `development_behavior_packs/`

**4. Diretórios do Minecraft**

Procure em locais conhecidos e configuráveis, incluindo:

- Windows / Microsoft Store.
- Windows / Xbox Games.
- Android, preferencialmente via ADB.
- Linux.
- Diretórios personalizados.

Exemplos:

`com.mojang/resource_packs`

`com.mojang/behavior_packs`

`com.mojang/development_resource_packs`

`com.mojang/development_behavior_packs`

**5. Mapeamentos anteriores e seleção manual**

Permita salvar associações manuais entre RP e BP.

Armazene os mapeamentos em um arquivo próprio do projeto, por exemplo:

`.bedrockuimanager/links.json`

Nunca associe automaticamente packs apenas por nomes semelhantes quando existirem UUIDs incompatíveis.

Permita relacionar múltiplos BPs ao mesmo RP.

## 4.3. Apresentação

A interface deverá apresentar claramente:

`RESOURCE PACK ↔ BEHAVIOR PACK`

Exiba:

- Nome.
- UUID.
- Caminho.
- Estado de identificação.
- Origem da associação.
- Avisos de incompatibilidade.

Inclua sempre uma opção para relinkar ou selecionar manualmente outro pack.

# 5. EXPLORER DE ARQUIVOS INTELIGENTE

Crie um Explorer unificado, com árvores independentes para RP e BP.

## Resource Pack

Identifique e apresente:

- `manifest.json`
- `content.zipe`
- `hbui/`
- `ui/`
- `textures/`
- `font/`
- `sounds/`
- `texts/`
- Outros diretórios presentes.

## Behavior Pack

Identifique:

- `manifest.json`
- `scripts/`
- `entities/`
- `items/`
- `blocks/`
- `functions/`
- `loot_tables/`
- `recipes/`
- Outros diretórios presentes.

## Identificação inteligente

Marque automaticamente:

- Arquivos JS que importam `@minecraft/server-ui`.
- Scripts que criam formulários.
- Scripts que utilizam ObservableString, ObservableBool e ObservableNumber.
- Arquivos HBUI que utilizam `engine.trigger`.
- Arquivos que utilizam `window.__commands__`.
- Arquivos que acessam `vanillaDduiDataStoreSetCommandGroup`.
- Arquivos de JSON UI.
- Arquivos HTML, CSS e JS relacionados a interfaces.

Permita abrir arquivos com clique simples ou duplo clique, respeitando o comportamento já existente do aplicativo.

# 6. SUPORTE COMPLETO A ORE UI / HBUI

Ore UI deve ser um sistema de primeira classe dentro do Bedrock UI Manager.

Não quero apenas abrir HTML em um editor de texto.

Quero um ambiente especializado em desenvolver interfaces para o sistema utilizado pelo Minecraft Bedrock.

## 6.1. Explorer Ore UI

O programa deve reconhecer automaticamente:

- `hbui/index.html`
- `hbui/index.js`
- `hbui/gameplay.html`
- `hbui/gameplay-<hash>.js`
- Arquivos CSS.
- Arquivos JS.
- Imagens.
- Vídeos.
- GIFs.
- Áudios.
- Fontes.
- Outros recursos referenciados pelos documentos HTML.

A navegação deverá identificar as relações entre arquivos.

Por exemplo:

`gameplay.html` utiliza `gameplay.js`, `custom.css` e `custom.js`.

Ao abrir qualquer arquivo, apresente suas dependências e referências.

## 6.2. Visualizador Ore UI

Implemente um visualizador específico para HBUI.

Ele deve permitir:

- Abrir arquivos HTML diretamente.
- Renderizar interfaces personalizadas.
- Visualizar alterações em CSS.
- Executar JavaScript em ambiente isolado.
- Carregar imagens e recursos locais.
- Testar botões e interações.
- Simular eventos de mouse, teclado e toque.
- Inspecionar elementos HTML.
- Inspecionar estilos calculados.
- Visualizar dimensões e posicionamento.
- Identificar elementos invisíveis ou fora da tela.
- Inspecionar erros JavaScript.
- Exibir logs e avisos.

O preview deverá ter atualização automática após salvar os arquivos.

Implemente suporte a redimensionamento de viewport, diferentes proporções e resoluções.

## 6.3. Compatibilidade com GamefaceUI / Cohtml

Considere as informações técnicas descobertas durante os testes de Ore UI:

- GamefaceUI utiliza Cohtml.
- A versão observada foi Cohtml 2.2.8.1.
- Foi identificado um ambiente V8.
- O comportamento não é necessariamente idêntico ao de navegadores Chromium convencionais.

O visualizador deverá possuir dois níveis:

**A. Browser Preview**

Utiliza o motor de renderização já disponível no aplicativo.

Deve oferecer máxima compatibilidade possível com HTML, CSS e JavaScript utilizados em HBUI.

**B. Gameface Compatibility Preview**

Implementa um modo especializado que reproduz as limitações e comportamentos conhecidos do Gameface.

A arquitetura deve permitir adicionar novas regras conforme forem descobertas.

Importante:

Não afirme que uma renderização Chromium é idêntica ao GamefaceUI real.

Diferencie claramente:

- Renderização nativa em ambiente compatível.
- Simulação.
- Mock de APIs.
- Funcionalidades que só podem ser verificadas dentro do Minecraft.

A fidelidade precisa ser tratada como uma meta técnica mensurável, não como uma promessa falsa.

## 6.4. Perfil de compatibilidade Gameface

Crie um sistema de diagnósticos para CSS e eventos.

Considere os seguintes comportamentos observados:

- `click` em determinados elementos `div` pode não funcionar; `mousedown` foi utilizado com sucesso.
- Algumas implementações de CSS Grid e propriedades modernas podem apresentar limitações.
- Foram observados problemas com `gap`, `min()`, `position: fixed`, `inset` e propriedades CSS customizadas.
- Atributos como `hidden` podem não apresentar o comportamento esperado.
- A fonte do Minecraft pode não possuir determinados caracteres Unicode.

Essas regras devem ser configuráveis por perfil de versão.

Não bloqueie automaticamente recursos modernos: mostre avisos, indique os problemas e permita ignorar cada diagnóstico.

Exemplo:

`⚠️ Possível incompatibilidade: CSS gap`

`⚠️ Evento click pode não ser recebido pelo Gameface`

`⚠️ Caractere não suportado pela fonte do Minecraft`

# 7. EXPLORER DE ROTAS ORE UI

Implemente um sistema para descobrir e organizar as rotas utilizadas pelo Minecraft.

O programa deve identificar estruturas semelhantes a:

```
{
  "fileName": "/hbui/index.html",
  "scope": [
    "in-game",
    "out-of-game"
  ],
  "supportedRoutes": [
    {
      "route": "/main-menu"
    }
  ]
}
```

Não presuma que essa estrutura está sempre em um arquivo específico. Procure-a nas fontes de metadados disponíveis.

Extraia:

- Arquivo relacionado.
- Scope.
- Rotas suportadas.
- Referências para arquivos HTML.
- Referências encontradas nos bundles JS.
- Informações de versão.

Rotas e telas mencionadas nas pesquisas que devem ser consideradas durante a investigação:

- `/main-menu`
- `death.bed`
- `ddui`
- `trade`
- `debug drawer`
- Outras rotas encontradas na versão instalada.

Não trate essa lista como completa ou universal.

## Visualização

Crie uma aba de rotas mostrando:

- Nome da rota.
- Arquivo relacionado.
- Tipo de interface.
- Versão em que foi encontrada.
- Scope.
- Disponibilidade de preview.
- Estado de compatibilidade.

Permita abrir uma rota diretamente no visualizador, quando houver informação suficiente para isso.

IMPORTANTE: em testes anteriores, o endereço interno permaneceu como `/hbui/gameplay.html#` mesmo quando outras telas estavam sendo exibidas.

Portanto, não dependa exclusivamente de `location.pathname` para identificar a tela ativa.

Quando a identificação não for possível, informe isso claramente.

# 8. DESCOBERTA DA INSTALAÇÃO VANILLA

Crie um sistema chamado `VanillaGameExplorer`.

Ele deve localizar automaticamente os arquivos HBUI da instalação do Minecraft.

Procure em diretórios conhecidos e permita configuração manual.

Exemplo de localização Windows:

`C:\XboxGames\Minecraft for Windows\Content\data\gui\dist\hbui`

O sistema deverá:

- Identificar instalações disponíveis.
- Identificar a versão.
- Detectar arquivos vanilla.
- Listar bundles.
- Identificar hashes.
- Mostrar tamanho dos arquivos.
- Identificar diferenças entre versões.
- Permitir navegar nos arquivos vanilla em modo somente leitura.

## Sincronização de hashes

O arquivo `gameplay.html` pode conter referências como:

`gameplay-6de8e340eddced55490b.js`

Esses hashes podem mudar após atualizações.

Implemente:

- Detecção automática da versão instalada.
- Identificação dos hashes utilizados pelo jogo.
- Comparação com o pack aberto.
- Diagnóstico de hashes antigos.
- Atualização assistida das referências.
- Diff antes da alteração.
- Backup do arquivo original.
- Possibilidade de desfazer.

Nunca sobrescreva alterações personalizadas sem apresentar uma comparação.

Também não presuma que todos os bundles referenciados precisam estar dentro do RP. Diferencie arquivos fornecidos pelo jogo e arquivos fornecidos pelo pack.

# 9. SCRIPT API — VISUALIZAR MENUS DIRETAMENTE DOS SCRIPTS

Esta é uma das funcionalidades centrais do projeto.

Quero abrir arquivos JS do Behavior Pack e conseguir visualizar os menus que eles criam.

Por exemplo:

`BP/scripts/main.js`

O aplicativo identifica que o arquivo importa `@minecraft/server-ui`, identifica os formulários criados e disponibiliza uma lista de interfaces encontradas.

Ao selecionar uma interface, ela deve ser aberta no preview.

## 9.1. Tipos de formulário

Reconheça e ofereça suporte a:

- `ActionFormData`
- `ModalFormData`
- `MessageFormData`
- `CustomForm`
- Formulários DDUI.
- ObservableString.
- ObservableBool.
- ObservableNumber.
- Outros tipos de interface encontrados nas APIs utilizadas pelo projeto.

A detecção deve considerar os imports reais, as versões declaradas no `manifest.json` e a estrutura dos scripts.

## 9.2. Análise de scripts

Implemente um módulo `ScriptUIParser`.

Utilize análise sintática AST sempre que possível.

Evite depender exclusivamente de expressões regulares.

Identifique:

- Construção de formulários.
- Títulos.
- Textos.
- Descrições.
- Botões.
- Imagens.
- Campos de texto.
- Toggles.
- Sliders.
- Dropdowns.
- Divisores.
- Valores padrão.
- Opções.
- Callbacks.
- Funções responsáveis por abrir o menu.
- Chamadas `.show(player)`.
- Relações entre formulários.
- Variáveis que alimentam a interface.

Permita navegar entre os formulários identificados em cada script.

## 9.3. Visualização interativa

Ao selecionar um formulário, apresente uma interface interativa.

Exemplo:

```
const form = new ActionFormData()
  .title("My Menu")
  .body("Select an option")
  .button("Start")
  .button("Settings");
```

O preview deve apresentar o menu correspondente.

O usuário poderá clicar nos botões e visualizar o resultado esperado.

Para formulários que utilizam valores dinâmicos:

- Identifique expressões desconhecidas.
- Disponibilize valores de teste.
- Permita modificar dados simulados.
- Mostre claramente quais informações são estáticas e quais são dinâmicas.

Não invente resultados de funções que não podem ser analisadas.

## 9.4. Relação código ↔ interface

A partir do preview, permita selecionar um componente e encontrar o trecho responsável pelo código.

A partir do código, permita identificar visualmente o componente relacionado.

Implemente navegação bidirecional entre:

- Arquivo.
- Função.
- Formulário.
- Elemento visual.
- Linha e coluna.

## 9.5. Execução simulada segura

Nunca execute scripts de packs arbitrários diretamente no processo principal da aplicação.

A simulação deve utilizar um ambiente isolado, com APIs controladas e sem acesso irrestrito ao sistema de arquivos, rede ou processos externos.

Implemente mocks apenas para as APIs necessárias.

Quando determinada função não puder ser reproduzida, mostre a limitação em vez de simular um resultado incorreto.

# 10. DDUI — INTEGRAÇÃO ENTRE SCRIPT E ORE UI

Implemente um módulo independente chamado `DDUIBridgeInspector`.

Utilize como referência o protocolo observado nos testes compartilhados.

## 10.1. Data Store

Identifique:

`minecraft`

E propriedades como:

`custom_form_data_{instanceId}`

Considere caminhos como:

- `title`
- `style_id`
- `closeButton.visible`
- `layout[N].text`
- `layout[N].label`
- `layout[N].tooltip`
- `layout[N].description`
- `layout[N].image_src`
- `layout[N].image_pack_id`
- `layout[N].disabled`
- `layout[N].visible`
- `layout[N].row_visible`

Considere também os campos de visibilidade relacionados aos diferentes tipos:

- `label_visible`
- `header_visible`
- `textfield_visible`
- `toggle_visible`
- `slider_visible`
- `dropdown_visible`
- `button_visible`
- `divider_visible`
- `spacer_visible`
- `image_visible`

## 10.2. Subscriptions

Reconheça chamadas semelhantes a:

```
engine.trigger(
  "query:subscribe/vanilla.ddui.string",
  subId,
  "minecraft",
  prop,
  path,
  false
);
```

Considere os tipos:

- string
- bool
- number
- object
- objectArray

Identifique eventos como:

- `query:subscribed/<subId>`
- `query:updated/<subId>`

## 10.3. Commands

Reconheça chamadas relacionadas a:

`window.__commands__.vanillaDduiDataStoreSetCommandGroup`

Incluindo:

- `setDataStorePathString`
- `setDataStorePathNumber`
- `setDataStorePathBool`
- `dataStoreButtonPress`
- `dataStoreCloseButtonPress`

Identifique os caminhos utilizados e relacione-os com seus elementos correspondentes.

## 10.4. Bridge Inspector

Crie uma interface visual para:

- Listar subscriptions.
- Listar propriedades observadas.
- Identificar publishers e subscribers.
- Visualizar valores atuais.
- Alterar valores simulados.
- Simular eventos de atualização.
- Simular cliques em botões.
- Visualizar os dados enviados e recebidos.
- Identificar erros.
- Comparar os dados esperados pelo script e pela página.

Permita importar logs e informações de testes feitos dentro do Minecraft.

IMPORTANTE: diferencie dados reais capturados de dados simulados.

# 11. INTEGRAÇÃO ENTRE ORE UI E JSON UI

Não quero dois editores completamente isolados.

Quero que o Bedrock UI Manager consiga trabalhar com os dois sistemas dentro do mesmo projeto.

Mantenha os recursos existentes de JSON UI, como:

- Preview.
- Simulação de bindings.
- Variables.
- Controls.
- Layout.
- Texturas.
- Elementos vanilla.
- Elementos personalizados.
- Editor de código.
- Inspector.
- Simulação de interações.

Adicione a possibilidade de abrir os dois sistemas em diferentes modos de visualização.

## Modos:

**JSON UI**

Utiliza o renderizador atual do Bedrock UI Studio.

**Ore UI**

Utiliza o novo renderizador HBUI.

**Combined Workspace**

Apresenta JSON UI e Ore UI dentro de um mesmo ambiente de edição.

**Experimental Overlay Preview**

Permite testar visualmente a composição de camadas entre JSON UI e Ore UI, quando o projeto utilizar os dois sistemas.

Nesse modo, disponibilize controle de:

- Posicionamento.
- Dimensões.
- Opacidade.
- Camadas.
- Ordem de renderização.
- Captura de input.
- Visibilidade.

Não presuma que essa sobreposição funciona em todas as telas ou versões do Minecraft. Diferencie uma composição visual no editor de uma sobreposição efetivamente comprovada dentro do jogo.

Considere também que JSON UI pode renderizar elementos específicos do Minecraft, como geometria de jogadores e itens, que não necessariamente podem ser reproduzidos no navegador.

# 12. EDITOR INTEGRADO E EDIÇÃO SIMULTÂNEA

O usuário deve poder trabalhar com múltiplos arquivos abertos simultaneamente.

Exemplo:

- `BP/scripts/menu.js`
- `RP/hbui/menu.js`
- `RP/hbui/menu.css`
- `RP/ui/hud.json`

Crie abas de arquivos e mantenha a identificação da origem de cada um.

O layout deverá possuir painéis redimensionáveis:

**Explorer:** arquivos RP e BP.

**Editor:** Monaco ou o editor já utilizado pelo projeto.

**Preview:** interface renderizada.

**Inspector:** elementos, propriedades, bindings, variáveis e informações da bridge.

**Console:** erros, warnings e logs.

Permita esconder ou redimensionar todos os painéis.

## Hot Reload

Ao salvar qualquer arquivo relacionado à interface:

- Atualize o preview.
- Atualize o inspector.
- Atualize as dependências.
- Reanalise o AST quando necessário.
- Atualize os diagnósticos.
- Mantenha o estado dos dados de teste sempre que possível.

Implemente atualização inteligente para não reiniciar todo o preview desnecessariamente.

## Histórico

Implemente:

- Undo.
- Redo.
- Histórico de alterações.
- Snapshots.
- Comparação de arquivos.
- Restauração de versões anteriores.

Nunca modifique arquivos do usuário silenciosamente.

# 13. CONFIGURAÇÕES — EDITOR EXTERNO

Adicione às configurações uma seção chamada **External Code Editor**.

Quero poder escolher qual editor externo será utilizado para abrir arquivos.

Suporte inicial:

- Visual Studio Code.
- VS Code Insiders.
- VSCodium.
- Sublime Text.
- Notepad++.
- Editor personalizado.

Permita:

- Detectar editores instalados.
- Selecionar o executável manualmente.
- Configurar argumentos.
- Escolher editor padrão.
- Abrir o arquivo atual.
- Abrir a pasta completa do projeto.

Ações:

`Open Current File Externally`

`Open Project Folder Externally`

Atalho:

`Ctrl + E` para abrir o arquivo atualmente selecionado no editor externo.

Quando possível, preserve a linha e coluna selecionadas.

## Sincronização

Se o arquivo for modificado e salvo externamente:

- Detecte a alteração.
- Atualize o editor interno.
- Atualize o preview.
- Atualize o inspector.
- Evite conflitos entre arquivos modificados dentro e fora do aplicativo.

Utilize um sistema de monitoramento de arquivos adequado à stack atual.

Nunca sobrescreva alterações externas sem avisar o usuário.

# 14. PACK BUILDER — IMPORTAÇÃO, CRIAÇÃO E EXPORTAÇÃO

Quero um sistema simples para preparar qualquer pack para uso no Minecraft.

Ele deve trabalhar com:

- Resource Packs.
- Behavior Packs.
- Projetos combinados.
- Arquivos `.mcpack`.
- Arquivos `.mcaddon`.

## 14.1. Criação de projetos

Permita criar um novo projeto a partir de:

- RP vazio.
- BP vazio.
- RP + BP.
- Pack existente.
- Template personalizado.

Gere os manifests necessários, UUIDs válidos e diretórios básicos.

## 14.2. Suporte ao content.zipe

Considere a descoberta experimental compartilhada em outubro de 2026.

Um arquivo vazio chamado:

`content.zipe`

Na raiz do Resource Pack, junto de `manifest.json`, foi utilizado para fazer o Minecraft selecionar `DirectoryPackWithEncryptionAccessStrategy`.

O comportamento observado permite que arquivos de `hbui/` do pack sejam utilizados no override dos arquivos Ore UI.

O arquivo precisa permanecer com zero bytes.

Exemplo:

```
MyResourcePack/
├── manifest.json
├── content.zipe
├── pack_icon.png
└── hbui/
    ├── gameplay.html
    ├── custom.js
    └── custom.css
```

Implemente:

- Verificação da existência do arquivo.
- Verificação do tamanho.
- Criação opcional automática.
- Remoção opcional.
- Diagnóstico.
- Validação de posicionamento.
- Aviso de compatibilidade por versão.

**Esse comportamento não é uma API oficial documentada. É um mecanismo experimental observado e poderá mudar ou deixar de funcionar em atualizações do Minecraft.**

Não o apresente como recurso oficialmente garantido.

A ativação deverá ser explícita pelo usuário.

## 14.3. Importação

Ao importar um `.mcpack` ou `.mcaddon`:

- Inspecione os arquivos.
- Identifique os manifests.
- Identifique RP e BP.
- Preserve a estrutura de diretórios.
- Identifique `hbui/`.
- Identifique `ui/`.
- Identifique scripts.
- Identifique dependências.
- Identifique arquivos ausentes.
- Disponibilize o projeto para edição.

Garanta extração segura de arquivos compactados, evitando Zip Slip, caminhos inválidos e sobrescrita não autorizada.

Não execute scripts do pack durante a importação.

## 14.4. Exportação

Implemente exportação para:

- `.mcpack` de Resource Pack.
- `.mcpack` de Behavior Pack.
- `.mcaddon` de projetos combinados, utilizando a estrutura de pacote validada.
- Pasta de desenvolvimento.
- Cópia para diretórios do Minecraft.

Antes de exportar, execute:

- Validação de JSON.
- Validação dos manifests.
- Verificação de UUIDs.
- Verificação de dependências.
- Verificação de arquivos referenciados.
- Verificação de recursos ausentes.
- Verificação de `content.zipe`, quando habilitado.
- Verificação dos hashes de HBUI.
- Verificação da estrutura final do ZIP.

**Regra obrigatória:** ao criar um `.mcpack`, `manifest.json` e `content.zipe` devem estar diretamente na raiz do arquivo compactado, nunca dentro de uma pasta adicional.

Disponibilize:

- Preview da exportação.
- Lista de arquivos incluídos.
- Avisos e erros.
- Dry Run.
- Exportar.
- Instalar no Minecraft.
- Abrir pasta de destino.

Não sobrescreva um pack existente sem confirmação e backup.

# 15. TESTES E EXEMPLOS REAIS

Utilize os exemplos existentes no projeto como fixtures.

Considere especialmente:

- Packs com `hbui/gameplay.html`.
- Arquivos JS e CSS personalizados.
- DDUI.
- CustomForm.
- ActionFormData.
- ObservableString.
- Bridge entre Script API e HBUI.
- JSON UI tradicional.

Use também o arquivo de referência `doom-rp.mcpack`, quando disponível no workspace.

Sua estrutura inclui:

- `manifest.json`
- `content.zipe`
- `hbui/gameplay.html`
- `hbui/oui-debug.js`
- `hbui/oui-debug.css`
- `hbui/playground.js`
- `hbui/playground.css`
- `hbui/media/`

O `playground.js` é um bundle grande. O aplicativo precisa lidar com arquivos desse tamanho sem congelar a interface.

Adicione testes automatizados para:

1. Abrir um RP.
2. Encontrar o BP vinculado.
3. Abrir um script.
4. Detectar seus formulários.
5. Renderizar o preview.
6. Editar um formulário.
7. Atualizar o preview.
8. Abrir um arquivo HBUI.
9. Simular a bridge DDUI.
10. Comparar código e interface.
11. Abrir arquivos no editor externo.
12. Exportar um `.mcpack`.
13. Validar o conteúdo do ZIP.
14. Reabrir o pack exportado.

# 16. INTERFACE E EXPERIÊNCIA DO USUÁRIO

O visual do Bedrock UI Manager deve transmitir a sensação de uma ferramenta profissional de desenvolvimento.

Não transforme a interface em um conjunto de páginas independentes e desconectadas.

Quero uma experiência integrada, com navegação simples.

Sugestão de navegação principal:

- Home.
- Projects.
- Explorer.
- JSON UI.
- Ore UI.
- Script UI.
- Bridge Inspector.
- Preview.
- Pack Builder.
- Settings.

As áreas devem reaproveitar os componentes visuais já existentes no Bedrock UI Studio.

O usuário deve conseguir alternar rapidamente entre os modos, sem perder os arquivos abertos e o contexto do projeto.

Implemente estados de carregamento, mensagens de erro úteis, indicadores de salvamento e diagnósticos compreensíveis.

Mantenha o suporte aos temas e preferências já existentes.

# 17. ARQUITETURA DOS NOVOS MÓDULOS

Organize os recursos de maneira modular.

Sugestão de módulos:

```
core/
  ProjectManager
  PackManager
  PackLinker
  FileWatcher
  HistoryManager

json-ui/
  ExistingRenderer
  ExistingInspector

ore-ui/
  HBUIExplorer
  HBUIParser
  GamefaceCompatibility
  VanillaGameExplorer
  RouteDiscovery
  HashManager

script-ui/
  ScriptUIParser
  FormDiscovery
  ScriptPreviewRuntime
  ScriptInspector

ddui/
  DDUIBridgeInspector
  DataStoreMock
  SubscriptionManager
  CommandMock

preview/
  PreviewManager
  HTMLPreview
  JSONUIPreview
  CombinedPreview
  RuntimeDiagnostics

editor/
  InternalEditor
  ExternalEditorManager
  ExternalFileSync

export/
  PackImporter
  PackBuilder
  PackValidator
  McpackExporter
  McaddonExporter
```

Adapte esses nomes à organização atual.

Não crie módulos duplicados sem necessidade.

# 18. REGRAS DE QUALIDADE E CONFIABILIDADE

Estas regras são obrigatórias:

1. Não remover funcionalidades existentes.
2. Não substituir o renderizador JSON UI sem necessidade.
3. Não simular compatibilidade que não foi comprovada.
4. Não executar scripts de terceiros sem isolamento.
5. Não sobrescrever packs originais automaticamente.
6. Não alterar manifests sem preservar UUIDs e dependências.
7. Não tratar mecanismos experimentais como APIs oficiais.
8. Não depender de uma única versão do Minecraft.
9. Não assumir que todos os formulários são construídos estaticamente.
10. Não depender apenas de regex para analisar JavaScript complexo.
11. Não congelar o aplicativo durante a leitura de bundles grandes.
12. Não realizar buscas indiscriminadas em todo o disco.
13. Não interromper o preview ao editar um arquivo que não exige reinicialização.
14. Não apresentar dados simulados como dados capturados do Minecraft.

Quando algo não puder ser reproduzido fora do jogo, mostre isso claramente.

A arquitetura deve permitir atualizar os perfis de compatibilidade conforme novas versões do Bedrock sejam lançadas.

# 19. CRITÉRIOS DE ACEITAÇÃO

Considere a implementação concluída somente após verificar os seguintes cenários:

### Projeto

- O produto foi renomeado para Bedrock UI Manager.
- Projetos antigos continuam funcionando.
- A migração preserva arquivos e configurações.
- O RP pode ser aberto normalmente.
- O BP relacionado é encontrado automaticamente.
- A associação manual funciona.

### JSON UI

- Todas as funcionalidades antigas continuam funcionando.
- O preview continua renderizando corretamente.
- Bindings e variables continuam funcionando.
- O editor não perdeu recursos existentes.

### Ore UI

- Arquivos HBUI podem ser explorados.
- HTML, CSS e JS podem ser editados.
- Recursos referenciados são localizados.
- O preview funciona.
- Hot Reload funciona.
- As rotas podem ser descobertas.
- Hashes podem ser comparados.
- O perfil Gameface identifica possíveis incompatibilidades.

### Script API

- Scripts podem ser abertos.
- ActionFormData é identificado.
- ModalFormData é identificado.
- MessageFormData é identificado.
- CustomForm é identificado quando utilizado.
- Menus identificados podem ser abertos no preview.
- Componentes podem ser relacionados às linhas do código.
- Valores dinâmicos podem ser simulados.

### DDUI

- Subscriptions são identificadas.
- Data stores são exibidos.
- Writes são identificados.
- Eventos podem ser simulados.
- Incompatibilidades entre script e HBUI são identificadas.

### Editor externo

- VS Code pode ser selecionado.
- Outros editores podem ser configurados.
- Ctrl+E funciona.
- Alterações externas são detectadas.
- O preview é atualizado.

### Exportação

- RP pode ser exportado.
- BP pode ser exportado.
- RP + BP podem ser empacotados.
- `.mcpack` é validado.
- `.mcaddon` é validado.
- `content.zipe` é criado corretamente quando habilitado.
- Os arquivos estão na estrutura correta.
- A reimportação funciona.

# 20. ORDEM DE IMPLEMENTAÇÃO

Implemente em etapas, mas não abandone funcionalidades importantes.

**FASE 1 — Fundação**

- Auditoria.
- DESIGN.md.
- Rebranding.
- Migração.
- Workspace.
- PackLinker.
- Explorer RP/BP.

**FASE 2 — Ore UI**

- Explorer HBUI.
- Editor HTML/CSS/JS.
- Preview.
- Gameface Compatibility Profile.
- Descoberta de rotas.
- Vanilla Explorer.
- Hash Manager.

**FASE 3 — Script API**

- ScriptUIParser.
- Identificação de formulários.
- Preview de ActionFormData.
- Preview de ModalFormData.
- Preview de MessageFormData.
- Suporte a CustomForm.
- Relação entre código e interface.

**FASE 4 — DDUI**

- Data Store.
- Subscriptions.
- Commands.
- Inspector.
- Simulação.
- Comparação entre script e HBUI.

**FASE 5 — Integração**

- Combined Workspace.
- Edição simultânea.
- Hot Reload.
- Preview de composição.
- Diagnósticos integrados.

**FASE 6 — Configurações**

- Editor externo.
- Sincronização.
- Monitoramento de arquivos.
- Preferências.

**FASE 7 — Pack Builder**

- Importação.
- Criação.
- Validação.
- Exportação.
- Instalação.
- Testes completos.

# 21. COMO VOCÊ DEVE TRABALHAR

Não quero apenas uma documentação explicando como tudo poderia funcionar.

Quero a implementação real dentro do repositório existente.

Trabalhe assim:

1. Audite o projeto.
2. Escreva o DESIGN.md.
3. Identifique os arquivos que precisam ser modificados.
4. Implemente os módulos.
5. Integre os módulos à interface atual.
6. Execute os testes existentes.
7. Crie testes para as novas funcionalidades.
8. Corrija os problemas encontrados.
9. Verifique regressões.
10. Atualize a documentação.

Ao concluir cada fase, registre o que foi realmente implementado e o que ainda está pendente em `IMPLEMENTATION_STATUS.md`.

Não declare uma funcionalidade concluída apenas porque existe um botão ou uma tela para ela.

O recurso precisa executar sua função.

Não interrompa o trabalho para perguntar sobre decisões que podem ser resolvidas examinando o código existente. Tome decisões técnicas coerentes com a arquitetura atual e documente-as.

Se determinada funcionalidade depender de informações ainda desconhecidas do Minecraft, implemente a parte que pode ser desenvolvida com segurança, crie uma camada de compatibilidade e documente a limitação.

**Prioridade máxima: preservar tudo o que já funciona no Bedrock UI Studio e construir sobre essa base.**

# RESULTADO FINAL

Quero que o Bedrock UI Manager seja capaz de abrir um projeto Minecraft Bedrock e entender a relação entre seus arquivos de interface e seus scripts.

Quero selecionar um script, encontrar os menus que ele cria, visualizar esses menus, editar seu código e acompanhar as alterações.

Quero selecionar arquivos Ore UI e visualizar o HTML renderizado, editar CSS e JavaScript, testar interações e inspecionar o comportamento.

Quero abrir JSON UI e continuar utilizando todo o sistema de edição que já existe.

Quero poder trabalhar com RP e BP simultaneamente, relacionar as diferentes interfaces e exportar tudo corretamente.

**A visão é transformar o Bedrock UI Manager no principal ambiente visual de desenvolvimento de interfaces para Minecraft Bedrock, reunindo JSON UI, Ore UI, DDUI e Script API em uma única ferramenta.**

## Uma recomendação importante

Eu daria bastante atenção a uma funcionalidade que pode se tornar o grande diferencial do aplicativo: o preview conectado entre Script e UI.

## Como imagino o fluxo ideal

BP/scripts/menu.js

Detectado

ActionFormData · ObservableString · CustomForm

### Interface Preview

My Custom Menu

Select an option below

Start Game

Settings

Exit

Preview interativo com valores simulados.

RP/hbui/menu.js

Conectado

Subscriptions · Data Store · Commands

Representação conceitual: o vínculo precisa ser comprovado pela análise do código ou pela execução de testes, não apenas pela semelhança dos nomes dos componentes.

Isso faria o programa deixar de ser simplesmente um editor de interfaces e se tornar uma ferramenta capaz de entender o funcionamento delas.

Minha maior preocupação técnica seria não confundir simulação com renderização real. O Minecraft possui comportamentos próprios no Gameface, JSON UI e Script API. O Manager deve oferecer a melhor simulação possível, mas também deixar claro quando determinada funcionalidade precisa ser validada dentro do jogo.