# Relatos humanos e escopo em 04/11/2026

- R63: modo JSON não abre corretamente; In Game em tela cheia voltou a tremer.
- Tester: background textures/ui/White configurado vermelho no jogo aparece branco no preview; diferença de escala. Somente capturas recebidas para este caso, sem arquivo-fonte identificado.
- UI Tester RP: arquivos hud_screen, jsonui_infinity_template, jsonui_template, server_form, _ui_defs e chest_screen e backups fornecidos; grid 3x3 correto no jogo e sobreposto no editor.
- Escala por resolução de tela deve ter maior fidelidade; distinguir resolução física, GUI scale e zoom do editor. gfx_guiscale_offset=-1 observado localmente é ajuste automático e não uma escala física de -1.
- Relatos de tester: estados Normal/Hover/Pressed e borda difíceis de entender; templates e condições visuais sem memorizar nomes. Usar a mesma textura em dois estados pode produzir aparência igual.
- Navegador de imagens e arquivos organizado por UI; importar UIs vanilla no projeto; sincronizar código e imagens em editores externos sem conflitos/perda de rascunhos.
- Exceção de HUD ao salvar, lembrada como c.none: reproduzida neste ensaio como c.some is not a function em auditSceneGeometry com offset não-array.
- tower_hud não exibe barras isoladamente, enquanto hud_screen as exibe; conferir composição, fontes de dados e contexto, não forçar visible globalmente.
- Aparência inteiramente orientada ao Ore UI, preservando todos os módulos.

A especificação nova de RP/BP/HBUI/DDUI/Script API está integralmente preservada em UI_MANAGER_SOURCE.md. Proposta de nome: Strata UI; migração pública não aplicada nesta correção.
