// Snapshot of the user-provided UI Tester RP template (read-only source).
// SHA256 e5a3a7c2756d5af8840d62d9ac8ce249a0f3cce9c83604b132645fc684572b19
// Routing and collection composition are generated in action-form-project.js.
export const actionFormTemplateModel = {
  'namespace': 'jsonui_infinity_template',
  'menu': {
    'type': 'panel',
    'size': ['45%', '80%'],
    'controls': [
      {
        'elemento@common_buttons.light_text_button': {
          'size': [16, 16],
          '$button_text': 'X',
          '$pressed_button_name': 'button.menu_exit',
          'anchor_from': 'top_right',
          'anchor_to': 'top_right',
          'offset': [-4, 4],
          'layer': 10,
        },
      },
      {
        'image_panel': {
          'type': 'panel',
          'size': ['100%', '100%'],
          'controls': [
            {
              'background': {
                'type': 'image',
                'texture': 'textures/ui/Black',
                'size': ['100%', '100%'],
                'layer': 0,
                'alpha': 0.8,
              },
            },
            {
              'overlayer': {
                'type': 'image',
                'texture': 'textures/ui/dialog_background_hollow_2',
                'size': ['100%', '100%'],
                'layer': 2,
              },
            },
          ],
        },
      },
      {
        'title': {
          'type': 'label',
          'text': '#title_text',
          'anchor_from': 'top_middle',
          'anchor_to': 'center',
          'color': [0, 0, 0, 1],
          'offset': [0, 12],
          'font_size': 'normal',
          'layer': 2,
        },
      },
      {
        'form_content_panel': {
          'type': 'panel',
          'anchor_from': 'top_middle',
          'anchor_to': 'top_middle',
          'offset': ['0px', '23px'],
          'size': ['100% - 16px', '100% - 65px'],
          'controls': [
            {
              'elemento@common.scrolling_panel': {
                'size': ['100%', '100%'],
                '$show_background': false,
                '$scrolling_content': 'jsonui_infinity_template.scroll_form_panel',
                '$scroll_size': [5, '100% - 4px'],
                '$scrolling_pane_size': ['100% - 4px', '100% - 2px'],
                '$scrolling_pane_offset': [2, 0],
                '$scroll_bar_right_padding_size': [0, 0],
                'layer': -1,
              },
            },
          ],
        },
      },
    ],
  },
  'custom_button': {
    '$padding|default': ['100%', 26],
    '$button_size|default': ['100%', 24],
    '$icon_size|default': [32, 32],
    '$default_button_texture': 'textures/ui/button_borderless_light',
    '$hover_button_texture': 'textures/ui/button_borderless_lighthover',
    '$pressed_button_texture': 'textures/ui/button_borderless_lightpressed',
    'type': 'panel',
    'size': '$padding',
    'controls': [
      {
        'main_ui': {
          'type': 'panel',
          'size': '$button_size',
          'controls': [
            {
              'panel_name': {
                'type': 'panel',
                'size': '$button_size',
                'bindings': [
                  {
                    'binding_type': 'view',
                    'source_control_name': 'image',
                    'resolve_sibling_scope': true,
                    'source_property_name': "(not (#texture = ''))",
                    'target_property_name': '#visible',
                  },
                ],
                'controls': [
                  {
                    'image': {
                      'type': 'image',
                      'layer': 200,
                      'size': '$icon_size',
                      'offset': [0, -5],
                      'bindings': [
                        {
                          'binding_name': '#form_button_texture',
                          'binding_name_override': '#texture',
                          'binding_type': 'collection',
                          'binding_collection_name': 'form_buttons',
                        },
                        {
                          'binding_name': '#form_button_texture_file_system',
                          'binding_name_override': '#texture_file_system',
                          'binding_type': 'collection',
                          'binding_collection_name': 'form_buttons',
                        },
                        {
                          'binding_type': 'view',
                          'source_property_name': "(not ((#texture = '') or (#texture = 'loading')))",
                          'target_property_name': '#visible',
                        },
                      ],
                    },
                  },
                ],
              },
            },
            {
              'form_button@common_buttons.light_text_button': {
                '$pressed_button_name': 'button.form_button_click',
                'anchor_from': 'top_left',
                'anchor_to': 'top_left',
                'size': '$button_size',
                '$button_text': '#form_button_text',
                '$button_text_binding_type': 'collection',
                '$button_text_grid_collection_name': 'form_buttons',
                '$button_text_max_size': ['100%', 20],
                'bindings': [
                  {
                    'binding_type': 'collection_details',
                    'binding_collection_name': 'form_buttons',
                  },
                ],
              },
            },
          ],
        },
      },
    ],
  },
  'grid_custom_button': {
    '$padding': ['33.333%', 36],
    '$button_size': ['100%', 32],
  },
};
