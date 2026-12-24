// Names written in the official samples (Mojang bedrock-samples, resource_pack/ui)
// that the wiki tables do not list. Finding a name in vanilla files proves that it
// exists there, not what it does: every row stays marked as not confirmed.
// Each row cites one file where it appears. test/samples-vocabulary.test.js fails
// when the samples gain a type, control key or value without an entry.
export const samplesSource = 'https://github.com/Mojang/bedrock-samples/tree/main/resource_pack/ui';
export const sampleOnlyDescription =
  'Encontrada só nos samples oficiais. A wiki não descreve o efeito; confirme no jogo.';
export const sampleOnlyTypeDescription =
  'Tipo encontrado só nos samples oficiais. A wiki não o descreve; confirme no jogo.';
const dynamic = 'valor dependente do contexto';
// name: [kind, file]
const properties = {
  requires: ['string', 'ui_common.json'],
  control_name: ['string', 'beacon_screen.json'],
  property_bag_for_children: ['object', 'persona_popups.json'],
  factory_variables: ['array', 'store_data_driven_screen.json'],
  use_custom_pocket_toast: [dynamic, 'chest_screen.json'],
  ttsIgnoreChildrenEnumeration: ['boolean', 'furnace_screen.json'],
  tts_skip_enumeration: [dynamic, 'ui_common.json'],
  color_corrected: ['boolean', 'gamma_calibration_screen.json'],
  replaced_while_inactive: ['boolean', 'hud_screen.json'],
  notify_ellipses_sibling: ['boolean', 'pdp_screen.json'],
  images: ['array', 'persona_cast_character_screen.json'],
  text_labels: ['array', 'persona_cast_character_screen.json'],
  target_cycler_to_compare: ['string', 'persona_cast_character_screen.json'],
  grid_item_when_current: ['string', 'persona_cast_character_screen.json'],
  grid_item_when_not_current: ['string', 'persona_cast_character_screen.json'],
  cycler_manager_size_control_target: ['string', 'persona_cast_character_screen.json'],
  select_button_name: [dynamic, 'persona_common.json'],
  hover_button_name: [dynamic, 'persona_common.json'],
  analog_button_name: [dynamic, 'persona_common.json'],
  debug: ['string', 'persona_popups.json'],
  gamepad_deflection_mode: ['boolean', 'persona_popups.json'],
  show_persona_coco: ['boolean', 'persona_SDL.json'],
  rotation_x: ['number', 'smithing_table_2_screen.json'],
  rotation_y: ['number', 'smithing_table_2_screen.json'],
  default_size_scales_to_ratio: ['boolean', 'store_common.json'],
  ignoreCollectionItem: ['boolean', 'store_common.json'],
  indent_control: ['string', 'ui_common.json'],
  place_holder_text_hover_color: [dynamic, 'ui_common.json'],
  hover_text_max_width: [dynamic, 'ui_common.json'],
  full_storage_color: ['array', 'ui_common.json'],
  scrollbar_always_visible: [dynamic, 'ui_common.json'],
  allow_scroll_even_when_content_fits: [dynamic, 'ui_common.json'],
  next_sub_page_button_name: [dynamic, 'ui_common.json'],
  prev_sub_page_button_name: [dynamic, 'ui_common.json'],
  tooltip_name: ['string', 'settings_sections/settings_common.json'],
  tooltip_top_content_control: ['string', 'settings_sections/settings_common.json'],
  tooltip_bottom_content_control: ['string', 'settings_sections/settings_common.json'],
  tooltip_area: [dynamic, 'settings_sections/settings_common.json'],
  tooltip_tts_value: [dynamic, 'settings_sections/settings_common.json'],
};
export const sampleOnlyProperties = Object.freeze(
  Object.fromEntries(
    Object.entries(properties).map(([name, [kind, evidence]]) => [
      name,
      Object.freeze({
        kind,
        // requires belongs to an entry of variables, never to the control itself.
        ...(name === 'requires' ? { types: ['variables'] } : {}),
        description: sampleOnlyDescription,
        source: samplesSource,
        evidence,
        uncertain: true,
      }),
    ]),
  ),
);
// type: file. The wiki lists scrollbar_track, but ui_common.json declares scroll_track.
export const sampleOnlyControlKinds = Object.freeze({
  scroll_track: 'ui_common.json',
  tooltip_trigger: 'settings_sections/settings_common.json',
  image_cycler: 'ui_common.json',
  label_cycler: 'ui_common.json',
  grid_page_indicator: 'persona_cast_character_screen.json',
});
// property: { value: file }
// Nomes de cor escritos como texto nos samples, no lugar de [r, g, b]. Ficam fora de propertyEnums
// para color continuar com o editor de cor; a ajuda só os lista, com o arquivo onde aparecem.
export const sampleNamedValues = Object.freeze({
  color: { black: 'persona_SDL.json', white: 'play_screen.json' },
});
export const sampleOnlyValues = Object.freeze({
  font_size: { medium: 'persona_SDL.json' },
  input_mode_condition: { gamepad: 'persona_common.json' },
  renderer: {
    qr_code_renderer: 'beta_feedback_qr.json',
    bundle_tooltip_renderer: 'gameplay_common.json',
    hotbar_slots_renderer: 'hud_screen.json',
    dash_renderer: 'hud_screen.json',
    locator_bar: 'hud_screen.json',
    editor_gizmo_renderer: 'hud_screen.json',
    editor_volume_highlight_renderer: 'hud_screen.json',
    editor_compass_renderer: 'hud_screen.json',
    profile_image_renderer: 'invite_screen.json',
    animated_gif_renderer: 'start_screen.json',
  },
});
