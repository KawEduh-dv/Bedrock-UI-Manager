# Pedidos humanos — 26/10/2026, r34

Preservar P0 e todas as funcionalidades; continuar a matriz0.8 sem anunciar release final.

- Capturas Screenshot2026-10-26 082735/082745/082836/082841/082844 em Pictures/Screenshots: menus de paleta, presets pesquisáveis com faixas de cores, tamanhos de amostra, inverter/gradientes/ordenar; barra contextual compacta e timeline/camadas como referência funcional. Não copiar skins, paletas nem binários comerciais.
- Instalação Aseprite fornecida: `C:/Program Files (x86)/Steam/steamapps/common/Aseprite`. Usar REA efetivamente, preparar motores necessários. Aprovação humana recebida para plano REA_NATIVE_SETUP_PLAN_R34.md: Ghidra/JDK locais e ambiente REA no Codex com backup, sem Java/PATH global.
- Controle de zoom na visualização nine-slice, preservando bordas/pixels ao testar formatos.
- Captura codex-clipboard-c262c602-c94d-4e0e-a242-e022288153db.png: diagnóstico de uv precisa de dois valores sobre variável de toggle. Investigar falso positivo. Nos Samples fornecidos, ui_template_toggles.json:22–29 usa defaults[] para uv/uv_size.
- Possibilidade futura de servir o Studio como site, abrir pastas/arquivos locais com autorização e baixar saídas. Acesso ao C: não irrestrito; funções REA/Git/nativas exigem ponte local. Registrar sem substituir P0 nem afirmar migração completa.

Implementação r34: paletas originais geradas matematicamente, opções compactas/ícones, busca com faixas, presets locais RGBA e GPL RGB, gradientes RGB/HSV, ordenação estável por8 critérios e Undo/Redo próprio da paleta. Não recolore pixels automaticamente. Roda RYB/normal maps, indexado, frames/cels/onion skin e pixel-perfect continuam pendentes.

Nine-slice: zoom25–800%, botões,100%,fit e Ctrl+wheel; arraste convertido por escala visual; raster e metadados lógicos preservados. Validação UV aceita somente o sentinel vazio de uv/uv_size, mantendo erros de tamanho/offset e vetores malformados.


## Adições r35

Pedido humano: acesso ao site de paletas gratuitas e várias paletas incluídas; nome/caminho escolhido em vez de textures/studio_generated/texture_UUID. Implementar Lospec via API pública acionada pelo usuário, biblioteca offline com créditos/licença e escolha de destino antes de gravar. Não mudar P0 nem apagar features/IDs.
