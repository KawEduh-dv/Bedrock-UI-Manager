import { conditionExpression } from './actions.js';
import { actionFormTemplateModel } from './action-form-template-model.js';

// Each form owns its namespace/file. Only the router declares server_form.
// The original UI Tester model is cloned; no user pack is written here.
export function actionFormProject(forms) {
  if (!Array.isArray(forms) || !forms.length) throw Error('Adicione pelo menos um formulário.');
  const titles = new Set(),
    names = new Set(),
    files = [],
    routes = [];
  const route = condition => [
    { binding_type: 'global', binding_name: '#title_text', binding_name_override: '#template_title' },
    { binding_type: 'view', source_property_name: condition, target_property_name: '#visible' },
  ];
  for (const { title, namespace, template = 'list' } of forms) {
    if (typeof title !== 'string' || !title.trim() || title.length > 200)
      throw Error('Use um título de 1 a 200 caracteres.');
    if (
      !/^[a-z][a-z0-9_]*$/.test(namespace || '') ||
      namespace === 'server_form' ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(namespace)
    )
      throw Error('Use um nome de arquivo com letras minúsculas, números e sublinhado, começando por letra.');
    if (titles.has(title) || names.has(namespace))
      throw Error('Cada formulário precisa de título e arquivo únicos.');
    if (!['list', 'grid'].includes(template)) throw Error('Modelo de formulário desconhecido.');
    titles.add(title);
    names.add(namespace);
    const model = JSON.parse(
      JSON.stringify(actionFormTemplateModel).replaceAll('jsonui_infinity_template.', namespace + '.'),
    );
    const buttons = {
      type: template === 'grid' ? 'grid' : 'stack_panel',
      size: ['100%', '100%c'],
      ...(template === 'grid'
        ? {
            grid_dimensions: [3, 3],
            grid_fill_direction: 'horizontal',
            grid_rescaling_type: 'horizontal',
            grid_item_template: namespace + '.grid_custom_button',
          }
        : { orientation: 'vertical' }),
      factory: {
        name: 'buttons',
        control_name: namespace + '.' + (template === 'grid' ? 'grid_custom_button' : 'custom_button'),
      },
      collection_name: 'form_buttons',
      bindings: [
        {
          binding_name: '#form_button_length',
          binding_name_override: template === 'grid' ? '#maximum_grid_items' : '#collection_length',
        },
      ],
    };
    const data = {
      namespace,
      menu: model.menu,
      scroll_form_panel: {
        type: 'stack_panel',
        orientation: 'vertical',
        size: ['100%', '100%c'],
        controls: [
          {
            form_text: {
              type: 'label',
              text: '#form_text',
              size: ['100%', 'default'],
              bindings: [{ binding_name: '#form_text', binding_name_override: '#text' }],
            },
          },
          { buttons },
        ],
      },
      custom_button: model.custom_button,
    };
    if (template === 'grid')
      data['grid_custom_button@' + namespace + '.custom_button'] = model.grid_custom_button;
    // Explicit text binding keeps this label connected to the runtime title.
    const titleControl = data.menu.controls.find(row => row.title)?.title;
    if (titleControl)
      titleControl.bindings = [{ binding_name: '#title_text', binding_name_override: '#text' }];
    files.push({ name: namespace + '.json', relative: 'ui/' + namespace + '.json', data, root: 'menu' });
    const expression = conditionExpression({
      kind: 'compare',
      operator: '=',
      left: { kind: 'symbol', name: '#template_title' },
      right: { kind: 'literal', value: title },
    });
    routes.push({
      expression,
      control: { [namespace + '@' + namespace + '.menu']: { bindings: route(expression) } },
    });
  }
  const any = routes.map(row => row.expression).join(' or '),
    router = {
      namespace: 'server_form',
      main_screen_content: {
        type: 'panel',
        size: ['100%', '100%'],
        controls: [
          {
            server_form_factory: {
              type: 'factory',
              control_ids: {
                long_form: '@server_form.template_router',
                custom_form: '@server_form.custom_form',
              },
            },
          },
        ],
      },
      template_router: {
        type: 'panel',
        size: ['100%', '100%'],
        controls: [
          { 'normal@server_form.long_form': { bindings: route('(not (' + any + '))') } },
          ...routes.map(row => row.control),
        ],
      },
    };
  files.unshift({
    name: 'server_form.json',
    relative: 'ui/server_form.json',
    data: router,
    root: 'template_router',
  });
  files.push({
    name: '_ui_defs.json',
    relative: 'ui/_ui_defs.json',
    data: { ui_defs: files.filter(row => row.name !== 'server_form.json').map(row => row.relative) },
  });
  return { files, title: forms[0].title, root: 'template_router' };
}
