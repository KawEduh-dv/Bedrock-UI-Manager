# R15 — inspeção do tremor e barra do preview

Pedido humano de24/10/2026: inspecionar imediatamente o r14 aberto, corrigir tremor com prioridade máxima e manter somente ícones na barra rápida, com texto no hover.

## Observação e causa corrigida

A janela existente foi localizada e observada por Computer Use. Seu resources/app.asar tem SHA2563eb64ec2aa1313eb09dd3c42ec6909c90cdc19d0c174f8b41515b1a03d333bd9, idêntico ao r14 arquivado. Entre capturas, o Beacon mudou de tamanho e apareceram barras de rolagem. Ao voltar de fullscreen, o canvas permaneceu grande/cortado. Nenhum JSON original foi editado; a janela foi devolvida à tela cheia e permaneceu aberta.

fitGame alterava option.value da opção já selecionada antes de comparar select.value. O navegador atualiza automaticamente o valor do select nesse momento; a comparação perdia a mudança. Assim, o zoom selecionado podia ser4 enquanto o canvas ainda tinha937,95×527,59px, a escala anterior. Um redraw posterior aplicava a escala nova, produzindo salto. A regressão nova demonstra essa divergência no ASAR r14.

R15 compara preview.options.zoom/dimensões, que representam o desenho efetivo, antes de alterar a opção. O fit usa o mesmo clamp64..4096 do renderer. Apenas no In Game, overflow:hidden evita que barras automáticas alterem o tamanho disponível e realimentem o fit. O editor comum mantém rolagem. A mesma instância de viewport/canvas, bindings, tempo e seleção continua sendo utilizada.

Não se conclui que esta causa explica todo tremor possível: faltam outros estados, inputs, packs, DPI e comparação nativa. Não foram removidas animações nem congelados bindings para fazer o teste passar.

## Barra rápida

In Game, maximizar, enquadrar, opções, Contextos, simulação e inventário contextual mantêm todas as ações e handlers. Captions ficam ocultas e botões com32px mesmo quando rótulos globais estão ligados. title/aria-label localizados permanecem. A preferência global de rótulos continua disponível nas outras barras.

## Evidências

Todos os caminhos abaixo são relativos à raiz do repositório.

| Evidência | Resultado |
|---|---|
| artifacts/v08-r14-fit-regression-negative.log | Falha esperada no r14: escala selecionada diverge do canvas |
| artifacts/v08-r15-fullscreen-stability.log | Fonte:120frames/uma geometria,1920×1080/zoom4, sem overflow |
| artifacts/v08-r15-maximized-stability.log | Fonte maximizada:120frames estáveis, fit fracionário2,8851 |
| artifacts/v08-r15-asar-oreui-stability.log | ASAR r15, OreUI_API_RP/ui/beacon_screen.json,707controles,120frames estáveis; retorno+60resize/redraw,0redimensionamentos extras do backing store |
| artifacts/v08-r15-portable-stability.log / .json / .png | Portátil real r15: Beacon vanilla,707controles,120frames estáveis, retorno+60resize/redraw,0resizes extras; fonte preservada |
| artifacts/v08-r15-fit-stability.log |60quadros/480eventos resize, pixels/retângulos iguais,0opções extras e0resizes extras |
| artifacts/v08-r15-embedded-ui.log e v08-r15-asar-embedded.log | Mesma instância, fullscreen nativo/retorno, tempo/bindings e JSON preservados |
| artifacts/v08-r15-chrome-ui.log e v08-r15-asar-chrome.log | Ícones32px/captions ocultas com rótulos globais ligados; menus/localização/teclado preservados |
| artifacts/v08-r15-pointer-ui.log | Mouse real em botão/edit_box com arraste de inventário padrão |
| artifacts/v08-r15-unit.log |341/341PASS |

O primeiro ensaio do wrapper foi encerrado porque a janela oculta de teste não entregava requestAnimationFrame. O harness foi corrigido para usar uma janela visível no teste do portátil; o resultado final acima é do EXE real. Não foi necessário alterar o produto para contornar isso.

Captura real gerada pelo teste: ../../artifacts/v08-r15-portable-stability.png. Não representa equivalência integral com Minecraft: estados de inventário/coleções e posições de imagens ainda têm pendências registradas.

## Artefato e continuidade

artifacts/internal-2026-10-24-r15/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe

116951464bytes; SHA256f67c6082c057038e20b370433cd7ddec7908fc4b17946294aee93e53f8cf26b4; AuthenticodeNotSigned. Não é0.8 nem avaliação de reputação/malware. Nenhum build anterior apagado, nenhum processo do usuário encerrado. test/beacon-photo.js permanece sem diff.

P0 continua ativo. O r14 em execução não recebeu hotpatch: abrir o novo r15 é necessário para usar a correção. Próxima ação é medir o cenário humano no r15 e ampliar estados/DPI/input se persistir oscilação. Depois retomar FID/Monaco/contextos/navegação e demais requisitos. Gate0.8 permanece REPROVADA,840registros/791não resolvidos. Nenhum desligamento ou fluxo de energia configurado nesta etapa.
