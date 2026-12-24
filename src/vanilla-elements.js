import { CompoundPresetForm } from './compound-preset-form.js';
import { PresetPreview } from './preset-preview.js';
import { presetContract, uniquePresetNames } from './preset-contract.js';
import { get } from './model.js';
import { preparePaste } from './operations.js';
const definitions = [
  [
    'Fechar UI (X)',
    'Botões',
    'common_buttons.light_text_button',
    {
      size: [22, 22],
      $button_text: 'X',
      $pressed_button_name: 'button.menu_exit',
      anchor_from: 'top_right',
      anchor_to: 'top_right',
      offset: [-4, 4],
    },
  ],
  [
    'Fechar UI (texto)',
    'Botões',
    'common_buttons.light_text_button',
    { size: [100, 24], $button_text: 'Fechar', $pressed_button_name: 'button.menu_exit' },
  ],
  [
    'Botão de texto',
    'Botões',
    'common_buttons.light_text_button',
    { size: [120, 24], $button_text: 'Botão', $pressed_button_name: 'button.custom' },
  ],
  [
    'Toggle com texto',
    'Botões',
    'common_toggles.light_text_toggle',
    {
      size: [140, 24],
      $button_text: 'Alternar',
      $toggle_name: 'studio_toggle',
      $toggle_binding_type: 'none',
      $toggle_default_state: false,
    },
  ],
  [
    'Checkbox',
    'Botões',
    'common.checkbox',
    {
      size: [20, 20],
      $toggle_name: 'studio_checkbox',
      $toggle_binding_type: 'none',
      $toggle_default_state: false,
    },
  ],
  [
    'Toggle',
    'Botões',
    'common_toggles.light_text_toggle',
    {
      size: [90, 24],
      $button_text: 'Alternar',
      $toggle_name: 'studio_switch',
      $toggle_binding_type: 'none',
      $toggle_default_state: false,
    },
  ],
  [
    'Botão de rádio',
    'Botões',
    'common.radio_toggle',
    { size: [20, 20], $toggle_name: 'studio_radio', $toggle_binding_type: 'none', $radio_toggle_group: true },
  ],
  ['Caixa de texto', 'Entrada', 'common.text_edit_box', { size: [160, 24] }],
  ['Texto multilinha', 'Entrada', 'common.multiline_text_edit_box', { size: [180, 70] }],
  ['Texto transparente', 'Entrada', 'common.transparent_text_edit_box', { size: [160, 24] }],
  [
    'Slider vanilla',
    'Entrada',
    'common.slider',
    { size: [150, 20], $slider_name: 'studio_slider', $slider_box_layout: 'common.slider_button_layout' },
  ],
  ['Menu dropdown', 'Entrada', 'common.dropdown', { size: [160, 90], $dropdown_area: 'common.empty_panel' }],
  [
    'Painel de diálogo',
    'Painéis',
    'common_dialogs.main_panel_no_buttons',
    { size: [225, 180], $child_control: 'common.empty_panel' },
  ],
  [
    'Título vanilla',
    'Texto',
    'common_dialogs.standard_title_label',
    {
      $title_text: 'Título',
      $text_name: 'studio_title',
      $title_binding_condition: 'none',
      $title_text_binding_type: 'none',
      size: [180, 16],
    },
  ],
  [
    'Painel de rolagem',
    'Painéis',
    'common.scrolling_panel',
    { size: [180, 120], $scrolling_content: 'common.empty_panel' },
  ],
  [
    'Barra de progresso',
    'Indicadores',
    'common.progress_bar',
    { size: [182, 5], property_bag: { '#progress_percentage': 0.4, '#color': [1, 1, 1] } },
  ],
  [
    'Barra com relevo',
    'Indicadores',
    'common.progress_bar_beveled_overlay',
    {
      size: [182, 5],
      $progress_percentage_binding_name: '#progress_percentage',
      property_bag: { '#progress_percentage': 0.4, '#color': [1, 1, 1] },
    },
  ],
  [
    'Slot de inventário',
    'Inventário',
    'common.container_item',
    { size: [18, 18], $item_collection_name: 'inventory_items' },
  ],
  ['Slot de hotbar', 'Inventário', 'common.grid_item_for_hotbar', { size: [18, 18] }],
];
export function vanillaPresets(registry) {
  const presets = definitions.map(([name, category, ref, value]) => ({
    name,
    category,
    ref,
    value,
    available: registry.references.has(ref),
    classification:
      category === 'Inventário'
        ? 'runtime'
        : category === 'Entrada'
          ? 'configuration'
          : category === 'Painéis'
            ? 'visual'
            : 'native',
    requirements:
      category === 'Inventário'
        ? 'A coleção de itens precisa existir na tela do jogo.'
        : category === 'Entrada'
          ? 'Configure nomes de binding, conteúdo e conexão com o runtime conforme o uso.'
          : category === 'Botões'
            ? 'O estado local funciona; eventos externos exigem um handler do jogo/add-on.'
            : 'Composição visual com referências vanilla.',
  }));
  for (const [name, kind] of [
    ['Menu com abas', 'tabs'],
    ['Dropdown com opções', 'dropdown'],
  ])
    presets.push({
      name,
      kind,
      category: 'Composições',
      ref: 'common.empty_panel',
      value: {},
      available: ['common.empty_panel', 'common_toggles.light_template_toggle'].every(ref =>
        registry.references.has(ref),
      ),
      classification: 'native',
      requirements: 'Controles e bindings nativos. Valide a composição na versão do Minecraft escolhida.',
    });
  for (const preset of presets)
    if (preset.value.$pressed_button_name === 'button.menu_exit') {
      preset.classification = 'runtime';
      preset.requirements =
        'Solicita button.menu_exit à tela atual. A tela do jogo deve fornecer esse handler; não abre/fecha screens arbitrárias nem fecha o projeto no aplicativo.';
    }
  for (const [renderer, label] of [
    ['heart_renderer', 'Vida'],
    ['hunger_renderer', 'Fome'],
    ['armor_renderer', 'Armadura'],
    ['horse_jump_renderer', 'Pulo'],
    ['hud_player_renderer', 'Paperdoll'],
    ['mob_effects_renderer', 'Efeitos'],
  ]) {
    const found = [...registry.references.entries()].find(([, d]) => d.value.renderer === renderer);
    if (found)
      presets.push({
        name: label,
        category: 'HUD',
        ref: found[0],
        value: {
          visible: true,
          ignored: false,
          alpha: 1,
          bindings: (
            registry.resolve(found[1].name, found[1].value, found[1].data).value.bindings || []
          ).filter(b => b.binding_name_override !== '#visible' && b.target_property_name !== '#visible'),
          size: ['heart_renderer', 'hunger_renderer', 'armor_renderer'].includes(renderer)
            ? [81, 9]
            : [32, 32],
          anchor_from: 'center',
          anchor_to: 'center',
          offset: [0, 0],
        },
        available: true,
      });
  }
  for (const preset of presets)
    if (preset.category === 'HUD') {
      preset.classification = 'runtime';
      preset.requirements =
        'O renderer depende dos dados disponibilizados pelo Minecraft para a tela. A prévia usa dados de teste.';
    }
  return presets;
}
export class VanillaElements {
  constructor(host) {
    this.host = host;
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'vanilla-elements';
    document.body.append(this.dialog);
  }
  button(text, fn) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = () => {
      try {
        fn();
      } catch (e) {
        this.message.textContent = e.message;
      }
    };
    return b;
  }
  open() {
    this.visual?.dispose();
    this.dialog.replaceChildren();
    const title = document.createElement('h2');
    title.textContent = 'Adicionar elemento vanilla';
    const info = document.createElement('p');
    info.textContent =
      'Presets baseados nas definições carregadas. Herança, controles-filhos, bindings e parâmetros continuam editáveis; renderers nativos usam aproximações. Elementos de entrada podem depender de dados do jogo. Presets HUD são adicionados como instâncias independentes das condições de visibilidade exclusivas da HUD; a definição vanilla original permanece intacta.';
    this.select = document.createElement('select');
    this.select.setAttribute('aria-label', 'Preset vanilla');
    this.presets = vanillaPresets(this.host.registry);
    for (const category of new Set(this.presets.map(p => p.category))) {
      const group = document.createElement('optgroup');
      group.label = category;
      this.presets.forEach((p, i) => {
        if (p.category === category) {
          const option = new Option(p.name + (p.available ? '' : ' · definição ausente'), String(i));
          option.disabled = !p.available;
          group.append(option);
        }
      });
      this.select.append(group);
    }
    this.details = document.createElement('pre');
    this.value = document.createElement('textarea');
    this.value.rows = 12;
    this.value.setAttribute('aria-label', 'JSON do preset vanilla');
    this.message = document.createElement('p');
    this.dialog.append(
      title,
      info,
      this.select,
      this.details,
      this.value,
      this.message,
      this.button('Adicionar na seleção', () => {
        const { preset, selection, payload } = this.prepareInsertion();
        this.dialog.close();
        if (this.host.insert) this.host.insert(selection, payload, 'Adicionar ' + preset.name);
        else
          this.host.preview(
            selection.document,
            preparePaste(selection.document, selection.path, payload),
            'Adicionar ' + preset.name,
          );
      }),
      this.button('Desenhar no preview', () => {
        if (!this.host.draw) throw Error('A ferramenta de desenho não está disponível neste contexto.');
        const { selection, payload } = this.prepareInsertion();
        this.host.draw(selection, payload);
        this.dialog.close();
      }),
      this.button('Fechar', () => this.dialog.close()),
    );
    const advanced = document.createElement('details'),
      summary = document.createElement('summary');
    summary.textContent = 'Origem e parâmetros';
    advanced.className = 'vanilla-preset-advanced';
    advanced.append(summary, this.details, this.value);
    this.dialog.insertBefore(advanced, this.message);
    this.visual = this.host.assets ? new PresetPreview(this.dialog, this.host) : null;
    if (this.visual) this.dialog.insertBefore(this.visual.element, advanced);
    this.value.onchange = () => {
      try {
        void this.visual?.show(this.presets[Number(this.select.value)], JSON.parse(this.value.value));
      } catch (error) {
        this.message.textContent = error.message;
      }
    };
    this.dialog.onclose = () => this.visual?.clear();
    this.composition = new CompoundPresetForm(this.dialog, {
      document: () => this.host.selection().document,
      change: () => this.updateComposition(),
    });
    this.dialog.insertBefore(this.composition.element, this.visual?.element || advanced);
    this.select.onchange = () => this.render();
    this.render();
    this.dialog.showModal();
  }
  prepareInsertion() {
    const preset = this.presets[Number(this.select.value)],
      selection = this.host.selection();
    if (!selection.path?.length) throw Error('Selecione um painel ou raiz para receber o elemento.');
    const compound = preset.kind ? this.composition.payload() : null,
      value = compound?.value || uniquePresetNames(JSON.parse(this.value.value), selection.document),
      contract = presetContract(preset, this.host.registry, value, this.host.globals?.() || {});
    if (contract.missing.length)
      throw Error(
        'Configure os parâmetros no JSON do preset antes de inserir: ' + contract.missing.join(', '),
      );
    return {
      preset,
      selection,
      payload: {
        namespace: preset.ref.split('.')[0],
        name: compound?.name || 'elemento@' + preset.ref,
        value,
      },
    };
  }
  updateComposition() {
    try {
      const payload = this.composition.payload();
      this.value.value = JSON.stringify(payload.value, null, 2);
      this.message.textContent = 'Composição pronta · selecione Adicionar ou Desenhar.';
      void this.visual?.show(this.presets[Number(this.select.value)], payload.value);
    } catch (error) {
      this.message.textContent = error.message;
    }
  }
  render() {
    const p = this.presets[Number(this.select.value)];
    if (!p) return;
    this.composition?.show(p.kind);
    if (p.kind) {
      this.details.textContent =
        'Composição local · common.empty_panel + common_toggles.light_template_toggle · view bindings';
      this.updateComposition();
      return;
    }
    const d = this.host.registry.references.get(p.ref);
    if (!d) {
      this.visual?.clear();
      this.message.textContent = 'Carregue a base vanilla em Recursos.';
      return;
    }
    const resolved = this.host.registry.resolve(d.name, d.value, d.data);
    const defaults = Object.fromEntries(
      Object.entries(resolved.value).filter(([key]) => key.startsWith('$') && key.endsWith('|default')),
    );
    const chain = [];
    let next = d;
    const seen = new Set();
    while (next && !seen.has(next)) {
      seen.add(next);
      chain.push((next.data.namespace || '') + '.' + next.name);
      const ref = next.name.split('@')[1];
      next = ref ? this.host.registry.lookup(ref, next.data) : null;
    }
    this.details.textContent =
      'Herança desde a definição:\n' +
      chain.join('\n↓ ') +
      '\n\nTipo resolvido: ' +
      resolved.value.type +
      '\nFilhos diretos: ' +
      (resolved.value.controls?.length || 0) +
      '\nBindings: ' +
      (resolved.value.bindings?.length || 0) +
      '\n\nParâmetros com default:\n' +
      JSON.stringify(defaults, null, 2);
    this.value.value = JSON.stringify(p.value, null, 2);
    void this.visual?.show(p, p.value);
    this.message.textContent =
      'Classificação: ' +
      (p.classification || 'native') +
      ' · ' +
      (p.requirements || '') +
      ' · Referência: @' +
      p.ref;
  }
}
