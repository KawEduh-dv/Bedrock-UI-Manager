# Cenário real: KawEduh PC

O teste usa cópias de `development_resource_packs/KawEduh_PC_RP` e `development_behavior_packs/KawEduh_PC_BP`, junto da biblioteca vanilla instalada. Scripts do BP são lidos como texto e não são executados.

O JSON UI inclui seis janelas `input_panel` com `draggable: both`, controles herdados de `common.toggle`, bindings de visibilidade e botões de abrir, minimizar e fechar. A associação RP/BP usa a dependência reversa do manifesto do BP, com UUID e versão compatíveis.

## Verificado na interface da build 0.7.15-beta.1

1. Recursos vanilla e vínculo do BP resolvidos; as janelas iniciam fechadas.
2. Ativar `open_files` revela somente a janela de arquivos.
3. Arrastar a barra de título move a janela e seus filhos, sem modificar o texto JSON.
4. O botão de fechar continua recebendo clique dentro da barra arrastável.
5. As seis janelas abrem e fecham de forma independente.
6. O arquivo JSON da cópia de teste permanece com o mesmo SHA-256. Os packs originais não recebem gravações do teste.

Essas verificações passaram nas builds debug e release, sem erros JavaScript no fluxo. Relatório reproduzível: `scripts/test-rust-kpc.cjs --release`; evidências em `artifacts/rust-migration/kpc/result.json` e `desktop-success.png`.

## Problemas encontrados e corrigidos

- O estado global `#toggle_state` sobrescrevia o estado local de outros toggles.
- Bindings de controles ocultos ainda não materializados herdavam um estado de toggle alheio. O simulador agora usa o estado inicial falso quando o estado de uma fonte de toggle não está disponível, preservando a exceção de navegação dos exemplos vanilla.
- Um controle interativo ao fundo podia impedir que um `input_panel` arrastável à frente recebesse o gesto. O alvo agora respeita a ordem da cena e os botões filhos.

## Limites

O cenário foi exercitado em viewport lógica 960 × 540. Na resolução padrão menor, o próprio JSON calcula um painel de contenção com altura insuficiente para mover verticalmente a barra: o simulador respeita esse limite e não altera o pack para contorná-lo.

Este teste cobre o simulador do editor. A execução dentro do Minecraft, o roteamento de `server_form` pela factory e pelo título `KPC_DESKTOP_V1`, todos os bindings de dados fornecidos pelo jogo, controle/gamepad, escalas e localidades ainda precisam de validação específica. Ausência de erro JavaScript não implica fidelidade visual integral ao jogo.

## Revalidação beta.4 — 13/11/2026

O addon atual declara quatro janelas (files, settings, system e help) e alças arrastáveis de ícones. O teste foi atualizado para distinguir essas alças de janelas e entrar na simulação antes de procurar os atalhos. Abertura, fechamento independente, arraste da janela de arquivos com filhos e preservação do JSON passaram na build release. A gravação usa comandos de simulação para abrir as janelas e mouse real para arrastar/fechar arquivos. Isso não comprova interação completa dentro do Minecraft.
