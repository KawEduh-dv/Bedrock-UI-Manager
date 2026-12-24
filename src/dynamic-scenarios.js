import { scenarioSchema, schemaRows, scenarioRowLabel, scenarioRowText } from './scenario-schema.js';
import { discoverCollectionSchemas, repeatedTemplates } from './collection-discovery.js';
export function generatedRows(count, seed = 1, type = 'button') {
  let x = Number(seed) || 1;
  return Array.from({ length: Math.max(0, Math.min(500, Number(count) || 0)) }, (_, i) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return {
      type,
      '#form_button_text': 'Entrada ' + (i + 1) + ' · ' + (x % 10000),
      '#form_button_texture': '',
      '#custom_text': 'Campo ' + (i + 1),
      '#custom_input_text': '',
      '#custom_toggle_state': false,
      '#custom_toggle_enabled': true,
      '#custom_input_enabled': true,
      '#custom_slider_value': (x % 100) / 100,
      '#custom_slider_steps': 100,
      '#custom_dropdown_options': ['A', 'B', 'C'],
      '#custom_dropdown_selected': 0,
    };
  });
}
export class DynamicScenarios {
  constructor(host) {
    this.host = host;
    this.docs = new WeakMap();
  }
  state() {
    const doc = this.host.doc();
    if (!this.docs.has(doc))
      this.docs.set(doc, {
        collection: 'form_buttons',
        rows: generatedRows(3),
        title: 'Formulário',
        body: '',
        seed: 1,
      });
    return this.docs.get(doc);
  }
  apply() {
    return this.host.run ? this.host.run(() => this.applyNow(false)) : this.applyNow();
  }
  applyNow(notify = true) {
    const s = this.state(),
      values = this.host.simulator.values;
    if (s.kind === 'collection') {
      values['#' + s.collection] = structuredClone(s.rows);
      const schema = this.schema?.collections.get(s.collection);
      for (const key of schema?.dimensions || []) {
        const prior = values[key],
          cols = Array.isArray(prior) ? Math.max(1, prior[0]) : 1;
        values[key] = [cols, Math.ceil(s.rows.length / cols)];
      }
    } else if (s.kind === 'hud' || s.collection === 'hud') {
      values['#hud_title_text_string'] = s.title;
      values['#hud_subtitle_text_string'] = s.body;
      values['#actionbar_text'] = s.body;
      values['$actionbar_text'] = s.body;
    } else {
      values['#title_text'] = s.title;
      values['#form_text'] = s.body;
      values['#' + s.collection] = structuredClone(s.rows);
      if (s.collection === 'form_buttons') {
        values['#form_button_contents'] = s.rows.length;
        values['#form_type'] = 'long_form';
      }
      if (s.collection === 'custom_form') {
        values['#custom_form_length'] = s.rows.length;
        values['#form_type'] = 'custom_form';
      }
    }
    for (const key of Object.keys(values)) this.host.simulator.entries?.delete(key);
    if (notify) this.host.change();
  }
  open() {
    // Com o registro, os campos também vêm dos templates de grid e factory ainda sem linhas.
    const scene = this.host.scene?.(),
      registry = this.host.registry?.();
    this.schema = scene && registry ? discoverCollectionSchemas(scene, registry) : scenarioSchema(scene);
    const current = this.state(),
      values = this.host.simulator.values;
    if (values['#form_type'] === 'custom_form') current.collection = 'custom_form';
    if (Array.isArray(values['#' + current.collection]))
      current.rows = structuredClone(values['#' + current.collection]);
    if (typeof values['#title_text'] === 'string') current.title = values['#title_text'];
    if (typeof values['#form_text'] === 'string') current.body = values['#form_text'];
    const d = document.createElement('dialog');
    d.className = 'dynamic-scenarios';
    d.setAttribute('aria-label', 'Editor de Cenários Dinâmicos');
    const s = this.state(),
      el = (tag, text) => {
        const e = document.createElement(tag);
        if (text) e.textContent = text;
        return e;
      },
      b = (text, fn) => {
        const e = el('button', text);
        e.onclick = async () => {
          try {
            await fn();
          } catch (e) {
            status.textContent = e.message;
          }
        };
        return e;
      },
      field = (name, value, fn) => {
        const label = el('label', name + ' '),
          input = el('input');
        input.value = value;
        input.setAttribute('aria-label', name);
        input.onchange = () => fn(input.value);
        label.append(input);
        return label;
      },
      status = el('p');
    d.append(
      el('h2', 'Editor de Cenários Dinâmicos'),
      el(
        'p',
        'SIMULAÇÃO · altera dados de teste, nunca os controles do JSON. Estrutura real continua no Inspector, com Undo/Redo. Adaptadores locais não executam Script API.',
      ),
    );
    const detected = el('select');
    detected.setAttribute('aria-label', 'Coleção detectada no JSON UI');
    detected.append(new Option('Selecionar coleção detectada', ''));
    for (const [name, schema] of this.schema.collections)
      detected.append(new Option(name + ' · ' + schema.fields.size + ' campos', name));
    detected.onchange = () => {
      const schema = this.schema.collections.get(detected.value);
      if (!schema) return;
      s.kind = 'collection';
      s.collection = schema.name;
      s.rows = schemaRows(schema, 3, s.seed);
      kind.value = 'collection';
      collection.value = s.collection;
      refresh();
    };
    d.append(detected);
    const kind = el('select');
    kind.setAttribute('aria-label', 'Adaptador de cenário');
    const supported = [['Coleção JSON UI', 'collection']];
    if (this.schema.collections.has('form_buttons') || this.schema.features.has('#form_button_contents'))
      supported.push(['ActionForm', 'action'], ['MessageForm', 'message']);
    if (this.schema.collections.has('custom_form') || this.schema.features.has('#custom_form_length'))
      supported.push(['ModalForm', 'modal']);
    if (this.schema.features.has('#hud_title_text_string') || this.schema.features.has('#actionbar_text'))
      supported.push(['HUD / Actionbar', 'hud']);
    for (const [name, id] of supported) kind.append(new Option(name, id));
    if (!supported.some(([, id]) => id === (s.kind || 'action'))) {
      s.kind = 'collection';
      s.collection = this.schema.collections.keys().next().value || '';
      s.rows = this.schema.collections.has(s.collection)
        ? schemaRows(this.schema.collections.get(s.collection), 3, s.seed)
        : [];
    }
    kind.value = s.kind || 'action';
    const collection = el('input');
    collection.setAttribute('aria-label', 'Coleção do cenário');
    collection.value = s.collection;
    collection.onchange = () => {
      s.collection = collection.value.replace(/^#/, '');
    };
    kind.onchange = () => {
      s.kind = kind.value;
      s.collection =
        kind.value === 'modal'
          ? 'custom_form'
          : kind.value === 'hud'
            ? 'hud'
            : kind.value === 'collection'
              ? this.schema.collections.keys().next().value || ''
              : 'form_buttons';
      collection.value = s.collection;
    };
    d.append(
      kind,
      collection,
      field('Título do cenário', s.title, v => (s.title = v)),
      field('Descrição / subtítulo', s.body, v => (s.body = v)),
      field('Seed', s.seed, v => (s.seed = Number(v))),
    );
    const count = el('input');
    count.type = 'number';
    count.min = 0;
    count.max = 500;
    count.value = s.rows.length;
    count.setAttribute('aria-label', 'Quantidade de entradas');
    const list = el('select');
    list.size = 9;
    list.setAttribute('aria-label', 'Entradas do cenário');
    const refresh = () => {
      const selected = list.selectedIndex;
      list.replaceChildren(
        ...s.rows.map(
          (r, i) =>
            new Option(i + ' · ' + scenarioRowLabel(r, this.schema.collections.get(s.collection)), String(i)),
        ),
      );
      list.selectedIndex = Math.min(Math.max(0, selected), s.rows.length - 1);
      count.value = s.rows.length;
      edit.value = JSON.stringify(s.rows[list.selectedIndex] || {}, null, 2);
    };
    const edit = el('textarea');
    edit.rows = 8;
    edit.setAttribute('aria-label', 'Dados da entrada selecionada');
    list.onchange = () => (edit.value = JSON.stringify(s.rows[list.selectedIndex] || {}, null, 2));
    const rowType = el('select');
    rowType.setAttribute('aria-label', 'Tipo de entrada');
    for (const name of ['button', 'label', 'input', 'toggle', 'slider', 'dropdown'])
      rowType.append(new Option(name, name));
    d.append(
      count,
      rowType,
      b('Preencher por seed', () => {
        s.rows =
          s.kind === 'collection' && this.schema.collections.has(s.collection)
            ? schemaRows(this.schema.collections.get(s.collection), count.value, s.seed)
            : generatedRows(count.value, s.seed, rowType.value);
        refresh();
      }),
      b('Adicionar elemento', () => {
        if (s.rows.length >= 500) throw Error('Limite: 500 entradas.');
        s.rows.push(
          s.kind === 'collection' && this.schema.collections.has(s.collection)
            ? schemaRows(this.schema.collections.get(s.collection), 1, s.seed + s.rows.length)[0]
            : generatedRows(1, s.seed + s.rows.length, rowType.value)[0],
        );
        refresh();
      }),
      b('Duplicar entrada', () => {
        if (s.rows.length >= 500) throw Error('Limite: 500.');
        if (list.selectedIndex >= 0)
          s.rows.splice(list.selectedIndex + 1, 0, structuredClone(s.rows[list.selectedIndex]));
        refresh();
      }),
      b('Remover entrada', () => {
        if (list.selectedIndex >= 0) s.rows.splice(list.selectedIndex, 1);
        refresh();
      }),
      b('Subir entrada', () => {
        const i = list.selectedIndex;
        if (i > 0) {
          [s.rows[i - 1], s.rows[i]] = [s.rows[i], s.rows[i - 1]];
          list.selectedIndex = i - 1;
        }
        refresh();
      }),
      b('Descer entrada', () => {
        const i = list.selectedIndex;
        if (i >= 0 && i < s.rows.length - 1) {
          [s.rows[i + 1], s.rows[i]] = [s.rows[i], s.rows[i + 1]];
          list.selectedIndex = i + 1;
        }
        refresh();
      }),
      b('Limpar entradas', () => {
        s.rows = [];
        refresh();
      }),
      list,
      edit,
      b('Atualizar entrada', () => {
        const row = JSON.parse(edit.value);
        if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error('Informe um objeto.');
        if (list.selectedIndex >= 0) s.rows[list.selectedIndex] = row;
        refresh();
      }),
    );
    d.append(
      b('Aplicar à seleção (grid / stack)', () => {
        const n = this.host.selection?.();
        if (!n || !['grid', 'stack_panel'].includes(n.value.type))
          throw Error('Selecione um grid ou stack panel na prévia.');
        this.apply();
        if (n.value.type === 'grid') {
          const columns = Math.max(1, Number(n.value.grid_dimensions?.[0]) || 4);
          this.host.override(n, 'grid_dimensions', [columns, Math.ceil(s.rows.length / columns)]);
          this.host.override(n, 'maximum_grid_items', s.rows.length);
        } else if (!n.raw.controls?.length && repeatedTemplates(n).length) {
          // A factory gera as linhas a partir dos dados do cenário: não há filho para copiar.
          this.host.change();
          status.textContent =
            s.rows.length + ' linhas geradas pela factory a partir dos dados do cenário. JSON preservado.';
          return;
        } else {
          const template = n.raw.controls?.[0];
          if (!template) throw Error('Stack sem template filho. Crie um filho real no Inspector primeiro.');
          const [name, value] = Object.entries(template)[0];
          this.host.override(
            n,
            'controls',
            s.rows.map((row, i) => ({
              [name.split('@')[0] + '_' + i + (name.includes('@') ? '@' + name.split('@')[1] : '')]: {
                ...structuredClone(value),
                ...Object.fromEntries(Object.entries(row).filter(([key]) => key.startsWith('$'))),
                collection_index: i,
                ...(value.type === 'label'
                  ? {
                      text: scenarioRowText(row, this.schema.collections.get(s.collection)),
                    }
                  : {}),
              },
            })),
          );
        }
        this.host.change();
        status.textContent = 'Estrutura de cenário aplicada somente nesta instância. JSON preservado.';
      }),
    );
    const textField = field('Texto da entrada', '', v => {
        const row = s.rows[list.selectedIndex];
        if (row) {
          row['#form_button_text'] = v;
          row['#custom_text'] = v;
          refresh();
        }
      }),
      iconField = field('Ícone da entrada', '', v => {
        const row = s.rows[list.selectedIndex];
        if (row) {
          row['#form_button_texture'] = v;
          refresh();
        }
      });
    d.append(textField, iconField);
    const iconSearch = el('input'),
      iconPicker = el('select'),
      thumbnail = el('img');
    iconSearch.placeholder = 'Filtrar texturas do pack';
    iconSearch.setAttribute('aria-label', 'Buscar textura do botão');
    iconPicker.setAttribute('aria-label', 'Textura do botão ActionForm');
    thumbnail.style.cssText = 'width:48px;height:48px;object-fit:contain;image-rendering:pixelated';
    const textures = () =>
        [...new Set(this.host.assets?.paths.keys() || [])]
          .filter(p => p.toLowerCase().includes(iconSearch.value.toLowerCase()))
          .slice(0, 200),
      filterIcons = () => iconPicker.replaceChildren(...textures().map(path => new Option(path, path)));
    iconSearch.oninput = filterIcons;
    filterIcons();
    d.append(
      el(
        'p',
        'O ícone pertence aos dados de cada botão (#form_button_texture). Se estiver vazio, o formulário não recebeu um ícone. Escolha uma textura disponível no pack/base e aplique a simulação.',
      ),
      iconSearch,
      iconPicker,
      thumbnail,
      b('Usar textura no botão selecionado', async () => {
        const row = s.rows[list.selectedIndex];
        if (!row) throw Error('Selecione uma entrada.');
        const texture = iconPicker.value;
        if (!texture) throw Error('Nenhuma textura encontrada.');
        const key =
          s.kind === 'collection'
            ? [...(this.schema.collections.get(s.collection)?.fields.values() || [])].find(
                f => f.kind === 'texture',
              )?.key
            : '#form_button_texture';
        if (!key)
          throw Error('A coleção não declara um binding de textura; edite o campo desejado nos dados JSON.');
        row[key] = texture;
        if (key === '#form_button_texture') row['#form_button_texture_file_system'] = 'InUserPackage';
        iconField.querySelector('input').value = texture;
        refresh();
        const image = await this.host.assets.load(texture);
        if (image) thumbnail.src = image.src;
        this.apply();
        status.textContent = 'Ícone aplicado aos dados deste botão; JSON UI preservado.';
      }),
    );
    const json = el('textarea');
    json.rows = 5;
    json.setAttribute('aria-label', 'JSON do cenário');
    d.append(
      b('Exportar cenário', () => (json.value = JSON.stringify({ version: 1, ...s }, null, 2))),
      json,
      b('Importar cenário', () => {
        const input = JSON.parse(json.value);
        if (
          !Array.isArray(input.rows) ||
          input.rows.length > 500 ||
          typeof input.collection !== 'string' ||
          !/^\w+$/.test(input.collection)
        )
          throw Error('Cenário inválido.');
        Object.assign(s, {
          rows: input.rows,
          collection: input.collection,
          title: String(input.title || ''),
          body: String(input.body || ''),
          seed: Number(input.seed) || 1,
        });
        collection.value = s.collection;
        refresh();
      }),
      b('Aplicar simulação', () => {
        this.apply();
        status.textContent = 'Cenário aplicado. JSON original preservado.';
      }),
      b('Restaurar padrão', () => {
        const n = this.host.selection?.();
        if (n)
          for (const k of ['controls', 'grid_dimensions', 'maximum_grid_items'])
            this.host.override(n, k, undefined);
        for (const key of [
          '#' + s.collection,
          '#title_text',
          '#form_text',
          '#form_button_contents',
          '#custom_form_length',
          '#form_type',
          '#hud_title_text_string',
          '#hud_subtitle_text_string',
          '#actionbar_text',
        ])
          delete this.host.simulator.values[key];
        this.host.change();
        status.textContent = 'Substituições do adaptador removidas.';
      }),
      status,
      b('Fechar', () => {
        d.close();
        d.remove();
      }),
    );
    document.body.append(d);
    refresh();
    d.showModal();
  }
}
