# Bedrock UI Studio 0.7.4 — validação e desempenho

## Resultado e limites

Esta atualização corrige problemas concretos do editor, da simulação e do carregamento. Não representa execução completa do motor do Minecraft. Scripts dos add-ons não são executados: os dados de cenários substituem os valores fornecidos pelo jogo. O UI+ continua parcialmente incompatível e a primeira montagem de estados grandes continua lenta.

## Fidelidade e edição

- Nine-slice: as nove partes usam vizinho mais próximo e bordas compartilhadas alinhadas à grade física. A opção automática abaixo de 100% não aplica mais suavização às fatias. Um ensaio de pixels preto/branco em 67%, 150% e 200% não encontrou cores intermediárias.
- Pokédex: um painel dependia da textura de seu próprio filho para ficar visível. A poda antecipada impedia calcular esse binding. Os filhos necessários à convergência agora são avaliados antes da poda visual, com escopo por instância. O teste real exige as texturas da Pokébola e da Pokédex. O quadro externo pertence à composição de server_form; abrir apenas main_pokedex mostra o componente isolado.
- Reutilização de templates: a proteção contra recursão considera a origem dos controles. Reutilizações finitas aninhadas não são confundidas com ciclos. Isso recupera, por exemplo, o botão Opções no menu inicial.
- Unidades %x/%y usam o eixo do próprio elemento. A logo inicial medida passou de 264×90 para 264×49,764. O alinhamento vertical dos textos usa as métricas reais da fonte, sem deslocamentos exclusivos por nome de inventário.
- Ctrl+clique abre a definição referenciada. Alt+Shift+F formata JSON; Tab e Shift+Tab indentam. O menu de contexto do código permite selecionar o controle correspondente na prévia/Inspector. Selecionar visualmente não muda automaticamente o modo Visual para Dividido.
- Autocomplete automático e Alt+Espaço foram testados com aceitação imediata por Tab. O atalho explícito não abre o menu de sistema do Windows quando o editor está focado.
- JSON inválido permanece no editor; o erro informa posição e a última prévia válida fica preservada. Edições visuais ficam bloqueadas até corrigir a sintaxe.

## Cenários, NPC e inventário

O navegador de condições inspeciona a árvore resolvida, inclusive herança e ramos ocultos. Para condições derivadas de prefixos, tenta rastrear o valor de entrada original. No Pokécraft, isso permite fornecer o título esperado sem substituir globalmente uma variável interna de cada ícone. A seleção de cenário remove os valores pertencentes ao cenário anterior para reduzir estados misturados.

O adaptador NPC oferece estudante sem botões e com até seis ações, professor básico e avançado. As factories com control_name recebem as linhas simuladas; os aliases dos eventos são resolvidos antes da ativação. Adicionar/remover ações respeita o limite de seis. Comandos e URLs são dados de teste, não operações executadas externamente.

Hover de slots foi exercitado em inventário, baú, fornalha, bigorna, encantamentos e rebolo: 282 slots, sem reconstrução de layout por hover. O teste também verifica que o ícone vazio da offhand desaparece ao inserir um item e reaparece ao removê-lo. Isso não prova compatibilidade com todo container de todo add-on.

Para ver itens:

1. Abra a UI completa e escolha **Subinterfaces / contexto**.
2. Use **Preencher inventário com itens de teste** para popular as coleções detectadas.
3. Nas ferramentas de inventário, escolha item, coleção/slot e quantidade para editar dados individualmente. Ative arraste para trocar pilhas; a edição dos controles continua separada dos dados simulados.
4. Para ActionForm, abra **Cenários do pack → Editar dados do formulário / coleção**. Cada botão tem seu próprio #form_button_texture; o seletor de texturas permite fornecê-lo. Um caminho vazio nos dados não gera um ícone automaticamente.

Os dados simulados não reescrevem o resource pack. Receitas disponíveis e receitas de teste alimentam o mesmo preview; não há uma segunda tela artificial para a bancada 3×3.

## Carregamento e biblioteca vanilla

Recursos agora respeitam vanilla < fontes adicionais < projeto ativo. Mapas de caminho substituem buscas lineares repetidas na indexação. Imagens decodificadas são reaproveitadas quando sua origem não mudou; a troca da fonte invalida o recurso correspondente. O cache permanece limitado a 512 imagens/128 MiB e oito variantes de cena.

A biblioteca em Recursos importa ZIP/pasta ou assets de releases oficiais do GitHub. Download, extração, hashing e indexação acontecem em worker, com progresso e cancelamento. Uma importação inválida não remove as anteriores. A biblioteca gerenciada mantém cópia e índice locais para reabrir offline, sem depender do ZIP original. O projeto ativo continua tendo prioridade.

Ensaio real do Full v1.26.50.4:

| Medida | Resultado |
|---|---:|
| ZIP transferido | 169.385.576 bytes |
| Arquivos instalados | 18.220 |
| Documentos UI / texturas | 207 / 8.465 |
| Tamanho instalado | 238.996.949 bytes |
| Download e preparação nesta execução | 58.773 ms |
| Reidratação offline do índice | 302 ms |

SHA256 conferido com o digest publicado: c0b6151f5f9a0c31ebe3c909dfc82d97f12473ed2c6e039aa7e22d667042026c. O tempo de rede não é benchmark isolado de CPU. Não são redistribuídos assets proprietários no executável. A versão ativa ainda é global; fixação de versão por projeto e gerenciamento completo de remoção/reindexação ficam pendentes.

## Desempenho antes/depois

Os números abaixo são o comparativo registrado na fase 0.7.3, preservado em RELATORIO-0.7.3.md e nos JSON de test/critical. Não devem ser apresentados como uma nova medição de FPS de todas as telas da 0.7.4.

| Operação na mesma máquina | Antes | Depois, empacotado 0.7.3 |
|---|---:|---:|
| Primeira ativação medida | 1.688 ms, duas reconstruções | Primeiras categorias: 437–836 ms |
| Categorias já visitadas | aproximadamente 755–878 ms | 6,9–9,6 ms |
| Painel lateral já visitado | reconstrução repetida | 6,5–8,8 ms |
| Layouts no intervalo ocioso após cliques | trabalho repetido observado | 0 |
| Pinturas no mesmo intervalo | animações desnecessárias | 0 |
| RAF mediana / P95 após interações | não coletado de forma comparável | 16,7 / 16,8 ms |

A melhora vem de eliminar reconstruções duplicadas, reutilizar cenas e separar animações de pintura das de geometria. A primeira visita ainda custa centenas de milissegundos. RAF ocioso não significa 60 FPS garantidos durante montagens. Heap após GC foi 117,58→135,81 MiB no ensaio curto: inclui caches e não prova ausência de vazamentos.

Na 0.7.4, a evidência adicional é hover de 282 slots sem reconstruções, cache de imagens preservado sob fontes inalteradas e importação pesada fora da thread da interface. Não foi produzido um benchmark histórico comparável de todas as versões anteriores do aplicativo.

Nova rodada no portátil 0.7.4, com 20 cliques físicos em categorias e dez alternâncias do painel:

| Medida atual | Resultado |
|---|---:|
| Primeiras cinco categorias | 403,4–850,4 ms |
| Dez categorias revisitadas ao final | 7,7–9,0 ms, zero layouts |
| Três primeiras alternâncias do painel | 533,5 / 846,5 / 530,1 ms |
| Sete alternâncias posteriores | 7,8–9,6 ms, zero layouts |
| Pinturas / layouts ociosos | 0 / 0 |
| RAF mediana / P95 | 16,7 / 16,8 ms |
| Heap JS após GC, início / final | 113,30 / 133,81 MiB |

O estado frio não melhorou de forma consistente em relação à 0.7.3: as duas primeiras alternâncias tiveram duas reconstruções e a terceira ainda precisou montar uma variante. O cache melhora revisitas, não elimina o bloqueio inicial. Dados completos em test/critical/sidebar-mouse-074.json.

## Validação e anexos

Suite atual: **94 testes, 94 aprovados**. Há testes reais de navegação/edição, autocomplete/menu de contexto, paleta de nine-slice, NPC, inventários, importação/offline e add-ons. Capturas locais ficam em test/critical e test/addon-compat; não são capturas do Minecraft.

Os documentos anexados orientaram a escolha de prioridades: motor compartilhado, recursos vanilla locais, estados editáveis, textura por entrada, navegação bidirecional, cache e desempenho. Dois anexos de menus de contexto são cópias idênticas. As ideias não implementadas não devem ser confundidas com recursos entregues.

Pendências relevantes: edição independente/destacar filhos de grids como fluxo padrão completo; editor universal de Aseprite/flipbooks; paridade integral de animações, materiais, Molang e render controllers; reconhecimento de todo estado produzido por scripts; correção completa do UI+; serviços online/perfil/social reais no menu inicial; montagem de grandes árvores em worker ou incremental por subárvore. A câmera dos modelos continua uma aproximação.

O aplicativo usa interface HTML/CSS/JavaScript dentro do Electron. O núcleo visual é web, mas a versão atual depende de IPC para arquivos, importação e recursos locais. Abrir o HTML diretamente no navegador não substitui essas funções; uma versão de navegador precisa de um adaptador de armazenamento/permissões.

## Portátil desta entrega

Arquivo: release/Bedrock UI Studio 0.7.4.exe, 116.628.944 bytes.
SHA256: E1ED0DB5A75BF82B5CBFAF33006C76DF9A2DBAA4D5CBB459D3FA51EC04D0CA74.

O ASAR desta construção foi validado com menu de contexto, autocomplete explícito/automático, escolha de textura ActionForm, nine-slice nos três zooms e importação por diálogo ZIP seguida de reinício offline sem o ZIP. Hover nos seis containers também passou no executável; nessa rodada os eventos de ponteiro foram despachados de forma controlada. A rodada de desenvolvimento anterior usou movimentos de mouse e passou. Rodadas com mouse no empacotado sofreram interferências de posição/foco e não são usadas como evidência de aprovação física.
