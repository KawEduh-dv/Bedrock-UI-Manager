// Composition follows the local Samples' common.dropdown and radio toggle
// contracts. No editor-only event or screen-opening instruction is exported.
export function compoundId(document) {
  const text = JSON.stringify(document?.data || {});
  let id = 'studio_menu',
    i = 1;
  while (text.includes(id)) id = 'studio_menu_' + ++i;
  return id;
}
export function compoundPreset({
  kind = 'tabs',
  id = 'studio_menu',
  title = 'Menu',
  entries,
  selected = 0,
  width = 280,
  height = 170,
}) {
  if (!['tabs', 'dropdown'].includes(kind)) throw Error('Composição desconhecida.');
  if (!/^[a-zA-Z_][\w]*$/.test(id)) throw Error('Nome interno inválido.');
  if (!Array.isArray(entries) || entries.length < 2 || entries.length > 30)
    throw Error('Use de 2 a 30 opções.');
  if (entries.some(e => !e.label?.trim())) throw Error('Cada opção precisa de um nome.');
  if (!Number.isInteger(selected) || selected < 0 || selected >= entries.length)
    throw Error('Escolha a opção inicial.');
  if (
    !Number.isFinite(width) ||
    width < 120 ||
    width > 1200 ||
    !Number.isFinite(height) ||
    height < 80 ||
    height > 900
  )
    throw Error('Tamanho fora do intervalo.');
  const optionRow = (entry, i) => ({
    [id + '_option_' + i]: {
      type: 'toggle',
      size: ['100%', 24],
      toggle_name: id + '_choice',
      radio_toggle_group: true,
      toggle_group_forced_index: i,
      toggle_group_default_selected: selected,
      toggle_default_state: i === selected,
      checked_control: 'checked',
      unchecked_control: 'unchecked',
      checked_hover_control: 'checked_hover',
      unchecked_hover_control: 'unchecked_hover',
      button_mappings: [
        { from_button_id: 'button.menu_select', to_button_id: 'button.menu_select', mapping_type: 'pressed' },
      ],
      controls: ['unchecked', 'checked', 'unchecked_hover', 'checked_hover'].map(state => ({
        [state]: {
          type: 'panel',
          size: ['100%', '100%'],
          controls: [
            {
              background: {
                type: 'image',
                texture: 'textures/ui/dropdown_background',
                size: ['100%', '100%'],
                color: state.includes('hover') ? [0.8, 0.8, 0.8] : [0.55, 0.55, 0.55],
              },
            },
            {
              mark: {
                type: 'image',
                texture:
                  'textures/ui/' + (state.startsWith('checked') ? 'checkbox_filled' : 'checkbox_space'),
                size: [10, 10],
                anchor_from: 'left_middle',
                anchor_to: 'left_middle',
                offset: [6, 0],
                layer: 1,
              },
            },
            {
              label: {
                type: 'label',
                text: entry.label,
                size: ['100% - 24px', '100%'],
                anchor_from: 'left_middle',
                anchor_to: 'left_middle',
                offset: [22, 0],
                text_alignment: 'left',
                color: [1, 1, 1],
                layer: 1,
              },
            },
          ],
        },
      })),
    },
  });
  const topLeft = { anchor_from: 'top_left', anchor_to: 'top_left' },
    group = id + '_choice',
    toggle = (entry, i) => ({
      [id + '_option_' + i + '@common_toggles.light_template_toggle']: {
        ...topLeft,
        size: kind === 'tabs' ? [92, 26] : ['100%', 24],
        $button_type_panel: 'common_buttons.new_ui_binding_button_label',
        $button_offset: [0, 0],
        $button_text_grid_collection_name: '',
        $button_text_binding_type: 'none',
        $button_binding_condition: 'none',
        $button_text: entry.label,
        $toggle_name: group,
        $toggle_binding_type: 'none',
        $toggle_enabled_binding_type: 'none',
        $radio_toggle_group: true,
        $toggle_group_forced_index: i,
        $toggle_group_default_selected: selected,
        $toggle_default_state: i === selected,
      },
    }),
    binding = name => [
      {
        binding_type: 'view',
        source_control_name: name,
        source_property_name: '#toggle_state',
        target_property_name: '#visible',
        resolve_sibling_scope: true,
      },
    ];
  let controls;
  if (kind === 'tabs') {
    // Buttons and pages are direct siblings: sibling scope is explicit and each
    // page keeps its own controls, allowing isolated visual editing afterwards.
    controls = entries.map((e, i) => {
      const row = toggle(e, i);
      Object.values(row)[0].offset = [0, i * 28];
      return row;
    });
    controls.push(
      ...entries.map((e, i) => ({
        [id + '_page_' + i]: {
          type: 'panel',
          ...topLeft,
          size: ['100% - 104px', '100%'],
          offset: [104, 0],
          bindings: binding(id + '_option_' + i),
          controls: [
            { heading: { type: 'label', ...topLeft, size: ['100%', 24], text: e.label, color: [1, 1, 1] } },
            {
              body: {
                type: 'label',
                ...topLeft,
                size: ['100%', '100% - 32px'],
                offset: [0, 32],
                text: e.body || 'Conteúdo da página',
                color: [1, 1, 1],
              },
            },
          ],
        },
      })),
    );
  } else {
    controls = [
      {
        [id + '_open@common_toggles.light_template_toggle']: {
          type: 'dropdown',
          ...topLeft,
          size: ['100%', 26],
          $button_type_panel: 'common_buttons.new_ui_binding_button_label',
          $button_offset: [0, 0],
          $button_text_grid_collection_name: '',
          $button_text_binding_type: 'none',
          $button_binding_condition: 'none',
          $button_text: title + ' ▾',
          $toggle_name: id + '_open',
          $toggle_binding_type: 'none',
          $toggle_default_state: false,
          dropdown_name: id + '_open',
          dropdown_content_control: id + '_content',
          dropdown_area: id,
        },
      },
      {
        [id + '_content']: {
          type: 'input_panel',
          ...topLeft,
          offset: [0, 28],
          size: ['100%', Math.min(height - 28, entries.length * 24 + 4)],
          layer: 42,
          modal: true,
          property_bag: { '#is_dropdown': true },
          bindings: binding(id + '_open'),
          controls: [
            {
              background: {
                type: 'image',
                texture: 'textures/ui/dropdown_background',
                size: ['100%', '100%'],
                layer: 0,
              },
            },
            {
              rows: {
                type: 'scroll_view',
                size: ['100%', '100%'],
                layer: 1,
                scroll_speed: 15,
                scroll_content: 'scrolling_content',
                scroll_view_port: 'viewport',
                controls: [
                  {
                    viewport: {
                      type: 'panel',
                      size: ['100%', '100%'],
                      clips_children: true,
                      controls: [
                        {
                          scrolling_content: {
                            type: 'stack_panel',
                            orientation: 'vertical',
                            size: ['100%', entries.length * 24],
                            ...topLeft,
                            controls: entries.map(optionRow),
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          ],
          button_mappings: [
            {
              from_button_id: 'button.menu_cancel',
              to_button_id: 'button.dropdown_exit',
              mapping_type: 'global',
            },
            {
              from_button_id: 'button.menu_select',
              to_button_id: 'button.dropdown_exit',
              mapping_type: 'global',
            },
          ],
        },
      },
    ];
  }
  return {
    namespace: 'common',
    name: id + '@common.empty_panel',
    value: {
      type: 'panel',
      size: [width, kind === 'tabs' ? Math.max(height, entries.length * 28) : height],
      controls,
    },
  };
}
