# Verificação 0.5.1

Correções no editor: seleção do ancestral interativo ao clicar em imagem/texto de botão; seleção individual opcional; ciclo Alt+clique e lista de controles no cursor; geometria de renderers nativos separada de seu layout; resize de componentes de slot; rótulos de seleção com tamanho fixo na tela; resolução de bindings derivados e referências entre controles; visibilidade inicial de dropdown preservada; escolha de raiz Pocket antes de labels auxiliares; texturas ausentes com xadrez roxo/preto e estado de carregamento/erro; Enter em campos de uma linha.

**Testado:** 41 testes unitários; criação pelo botão Novo e adição de botão pelo app; arraste de botão composto em 25 × 17 com imagem/texto juntos e undo/redo atômico; digitação, slider, dropdown e dropdown vanilla de Command Block; teste de funcionalidades How to Play/chest/LANG/ZIP; smoke test do aplicativo empacotado.

A auditoria abriu a raiz escolhida de cada um dos **207 JSONs UI** da cópia local dos samples. Resultado: nenhum erro JavaScript, nenhuma coordenada não finita e nenhum hash de arquivo original alterado. A contagem não equivale a testar todas as raízes, todos os estados, todas as interações ou fidelidade visual de todos os menus.

A opção **Simular renderers sem motor** fornece marcadores explícitos de renderers nativos sem implementação. Não substitui os renderizadores reais. Progress bars nativas têm representação local limitada; renderers transitórios sem dados não recebem hitboxes do tamanho da tela.

Ainda pendente: reprodução de renderers 3D e todos os eventos internos, preenchimento completo de coleções de serviços/menus, inventário com catálogo de itens e receitas e comparação visual completa de todas as telas. Não foi corrigido todo bug de todo arquivo.

## Raízes sem imagem/label estáticos na auditoria

Essa lista inclui bibliotecas, templates, telas condicionais e renderers nativos; requer triagem individual. Não é uma lista de arquivos vanilla inválidos.

- `ui/content_log.json`
- `ui/csb_sections/csb_common.json`
- `ui/csb_sections/csb_subscription_panel.json`
- `ui/day_one_experience_screen.json`
- `ui/debug_screen.json`
- `ui/display_logged_error_screen.json`
- `ui/feed_common.json`
- `ui/furnace_screen_pocket.json`
- `ui/gamepad_layout_screen.json`
- `ui/gameplay_common.json`
- `ui/hud_crosshair_overlay.json`
- `ui/marketplace_sdl/sdl_content_navigation.json`
- `ui/marketplace_sdl/sdl_image_row.json`
- `ui/marketplace_sdl/sdl_text_row.json`
- `ui/perf_turtle.json`
- `ui/persona_cast_character_screen.json`
- `ui/persona_popups.json`
- `ui/persona_SDL.json`
- `ui/popup_dialog.json`
- `ui/realms_common.json`
- `ui/realms_invite_link_settings_screen.json`
- `ui/realms_stories_transition_screen.json`
- `ui/select_world_screen.json`
- `ui/settings_sections/world_section.json`
- `ui/sidebar_navigation.json`
- `ui/smithing_table_2_screen_pocket.json`
- `ui/smithing_table_screen.json`
- `ui/storage_management.json`
- `ui/storage_migration_generic_screen.json`
- `ui/store_common.json`
- `ui/store_item_list_screen.json`
- `ui/store_sales_item_list_screen.json`
- `ui/submit_feedback_screen.json`
- `ui/third_party_store_screen.json`
- `ui/toast_screen.json`
- `ui/trade_2_screen_pocket.json`
- `ui/ui_common.json`
- `ui/ui_common_classic.json`
- `ui/ui_template_dialogs.json`
- `ui/ui_template_tabs.json`
- `ui/xbl_immediate_signin.json`
- `ui/_global_variables.json`
- `ui/_ui_defs.json`
