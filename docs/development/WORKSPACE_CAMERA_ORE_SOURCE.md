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