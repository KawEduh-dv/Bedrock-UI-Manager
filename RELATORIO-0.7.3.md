# Bedrock UI Studio 0.7.3 — sons vanilla, inventário e interpretação de overlays

Esta entrega é um hotfix com avanços no interpretador. Não conclui o interpretador universal nem todos os requisitos dos documentos anexados. A primeira construção de estados grandes ainda bloqueia a thread principal; UI+ ainda tem sobreposições e estados não reproduzidos corretamente.

## Alterações verificadas

- O som padrão deixou de ser um oscilador sintetizado. `sound_name`, `sound_volume` e `sound_pitch` do controle selecionam o evento vanilla. `random.click` foi lido da instalação local Microsoft.MinecraftUWP 1.26.5203.0, decodificado para PCM com a biblioteca que acompanha o próprio jogo e reproduzido pelo Web Audio. A decodificação ocorre em processo separado, com cache; não há decodificação no movimento do mouse. Nenhum som ou DLL do Minecraft é distribuído no executável.
- O cache WAV fica nos dados do aplicativo, separado por versão instalada. O helper PowerShell é copiado para fora do ASAR antes de ser executado; isso também é verificado no aplicativo empacotado. Se a base de definições ou a instalação não estiver disponível, o editor informa a indisponibilidade em vez de imitar o som com um sintetizador. A implementação atual cobre FSB com PCM de saída de 16 bits; não promete todos os codecs/versões de FMOD.
- O Steve era recortado pelo próprio retângulo de 30×30 do renderer. A projeção podia ser maior que esse retângulo, mas suas pernas eram eliminadas. O renderer agora usa o recorte efetivamente declarado pelos ancestrais, preservando a projeção pela largura. A opção manual de enquadrar o modelo inteiro continua disponível. Isso usa propriedades/geometria do renderer, sem uma condição para o arquivo do inventário ou para o Pokédex. A câmera continua sendo uma aproximação local, não a câmera nativa do Minecraft.
- O clique de uma aba fazia uma reconstrução dentro do simulador e outra no fim da ativação. A atualização dos dados agora antecede um único desenho. Os resultados de até oito estados de layout são reutilizados; alterações de fonte, resolução, recursos e dependências invalidam a cena correspondente.
- Os valores de bindings entre controles da cena anterior são usados como ponto de partida. O resultado ainda passa pela verificação de convergência; mudanças que exigem mais passos continuam sendo reavaliadas.
- Índices de grupos de toggles preservam exclusividade mesmo quando seu número é uma variável fornecida pelo motor. Isso evita que cada categoria acumule uma seleção independente.
- A medição com mouse revelou animações que reconstruíam toda a árvore após abrir/fechar o painel. Animações de alpha, UV e cor agora atualizam pintura e propagação de alpha sem reconstruir layout. Tamanho e posição continuam invalidando geometria. Animações de estados retidos inativos, de controles ocultos e de pintura fora do recorte são desconsideradas. O `play_event` de uma propriedade animada também é respeitado.

## Interpretação dos resource packs

A escolha de raiz passou a usar referências, herança, tipo resolvido e dependências ausentes. Foram removidas as regras por nome de arquivo para `settings_screen`/`server_form` e o atalho exclusivo do namespace `main_pokedex` em “Ver no contexto”. Esse comando agora apresenta os usos declarados, inclusive referências em propriedades.

O UI+ encontrado é uma pasta com manifesto, materiais, texturas, fontes, idiomas e UI. O nome do manifesto é “Bedrock Ui+ Beta v0.5”, mas sua versão interna é `[0,3,0]` e o mínimo declarado é `[1,20,0]`. Foram encontrados 74 arquivos JSON de UI, 38 namespaces explícitos, 36 arquivos sem namespace, 87 alterações por caminho, 578 bindings e oito definições de animação. As pastas ocultas `.ui_assets` também foram lidas.

Arquivos parciais sem namespace agora recebem contexto da camada inferior do mesmo recurso. Esse contexto não é incluído no JSON serializado nem acrescentado ao texto original. O preview pode usar a raiz herdada mesmo quando ela não foi repetida pelo overlay. Alterações como `painel/filho` são aplicadas às instâncias correspondentes, com origem de propriedade para o Inspector e suporte às modificações de controles. Alterações idênticas da cópia aberta e do recurso importado são deduplicadas.

Isso corrigiu a interpretação que antes abria apenas um slot isolado no UI+. Porém carregar milhares de controles não significa fidelidade: a captura atual do UI+ ainda mostra painéis sobrepostos, elementos extras e diagnósticos de recursão/estado. Ele deve ser considerado **parcial**, e não “compatível sem erros”. Não foram criados ajustes de posição/tamanho exclusivos para esse pack.

## Validação

- Suite de testes de modelo, JSONC, bindings, herança, recursos, inventário, animações e overlays: 80 testes. Os sete novos testes cobrem contexto implícito, raiz herdada, alteração por caminho com origem, deduplicação, toggle exclusivo, convergência aquecida, pintura incremental e animações ocultas/eventos.
- Aplicativo real: inventário pessoal 2×2, livro de receitas e contexto 3×3; screenshots do Steve; decodificação e reprodução do clique vanilla até o evento `ended`; importação do UI+ sem modificar o texto do inventário.
- A reprodução medida do clique tem 0,07015 s, dois canais e amostras não silenciosas. Isso confirma o arquivo/decodificação/reprodução; não é uma avaliação subjetiva da saída física dos alto-falantes.
- Interação: 20 cliques físicos nas categorias e dez cliques para abrir/fechar o painel lateral, com verificação do estado esperado e do texto original. O teste registra duração do handler, reconstruções, quantidade de cenas retidas, heap após GC e métricas dos processos Electron.
- Regressões: Play-Cam, edição JSON com acentos/cursor/foco e persistência em arquivo temporário, Ctrl+seleção com zoom/scroll, receitas/slots nativos, Pokémon e Torre. O teste do contexto do Pokédex foi atualizado para escolher um uso na lista genérica em vez de depender do antigo salto exclusivo.

## Medições e limites

O perfil inicial, nesta máquina e com 20 ativações pelo mesmo handler, registrou aproximadamente 755–878 ms por categoria, e 1.688 ms na primeira ativação com duas reconstruções. Não é uma medida de FPS nem um teste de todas as telas.

Depois das correções, o ensaio com mouse na versão de desenvolvimento registrou cerca de 7–10 ms ao revisitar categorias e 7–10 ms para reabrir estados do painel já armazenados. A primeira abertura/fechamento ainda levou cerca de 0,5–0,8 s. Logo, o custo de primeira montagem **não está resolvido**. No intervalo após as interações, houve zero reconstruções de layout, mediana de RAF de 16,7 ms e P95 de 16,8 ms; a animação UV ainda produziu aproximadamente dez pinturas por segundo, sem reconstruir a interface. Isso não garante 60 FPS sob carga, e o ensaio empacotado pode apresentar valores diferentes.

Os arquivos `test/critical/sidebar-mouse*.json`, `vanilla-hotfix.json` e `ui-plus-corpus.json` guardam condições e resultados. Perfis CPU e capturas PNG ficam locais, fora do Git. O cache tem limite de cenas; um ensaio curto com heap antes/depois não prova ausência de todos os vazamentos.

## Pendências explícitas

- Construção inicial assíncrona/incremental fora da thread principal e invalidação por subárvore, incluindo coleções grandes.
- Corrigir os estados sobrepostos/recursões e diferenças de layout do UI+ antes de declará-lo fiel.
- Analisador de compatibilidade em lote integrado à interface, classificação por pack, relatórios exportáveis e cancelamento de etapas longas.
- Pilha de packs com prioridade configurável e perfis de versões completos.
- Descoberta universal de contextos/estados de scripts; o editor ainda usa cenários locais e adaptadores de contexto nativo.
- Câmera, materiais, render controllers e Molang completos; todas as animações/interações do jogo não são executadas pelo editor.
- Validar outros formatos de áudio e instalações fora do pacote Microsoft.MinecraftUWP.

Nenhum arquivo original dos resource packs foi corrigido artificialmente para fazer as capturas passarem. O hotfix não deve ser apresentado como conclusão dessas pendências.

## Resultado do executável empacotado 0.7.3

Teste executado em `release/win-unpacked/Bedrock UI Studio.exe`, com perfil temporário novo, usando o mesmo ASAR incorporado ao portátil.

Hardware: Intel Xeon E5-2640 v3 a 2,60 GHz, 15,91 GiB de RAM, Windows 10.0.26300.

| Medida | Resultado |
|---|---:|
| Primeiras visitas às cinco categorias | 437–836 ms |
| Categorias revisitadas, últimas dez ativações | 6,9–9,6 ms |
| Primeiro fechamento/abertura do painel | 588 / 801 ms |
| Oito alternâncias posteriores do painel | 6,5–8,8 ms |
| Layouts reconstruídos no período após as interações | 0 |
| Pinturas no mesmo período, após culling de animações | 0 |
| Mediana / P95 dos intervalos RAF | 16,7 / 16,8 ms |
| Heap JS após GC, antes / depois do ensaio | 117,58 / 135,81 MiB |
| Limite de variantes de cena | 8 |

O aumento de heap inclui cenas armazenadas e não é prova de vazamento nem de ausência de vazamentos. O primeiro estado continua lento. A correção comprovada elimina reconstruções contínuas durante essas interações e reaproveita estados já montados.

Portátil gerado: `release/Bedrock UI Studio 0.7.3.exe`, 116.619.969 bytes.
SHA256: `A1925744F2F71A714C144A92295AF3935CF011898FEDB868B9340EFAC0E84A6D`.
