(() => {
  'use strict';

  // Keep this function self-contained so it can be copied into a development pack.
  function traceBedrockForm(form, kind, source = '', interfaceSource, runtimeBindings) {
    const copyBindings = input => {
      const values = Object.create(null);
      let incomplete = false, total = 0;
      let source = input;
      if (typeof source === 'function') {
        try { source = source(); } catch { return { values, incomplete: true }; }
      }
      if (source == null) return { values, incomplete };
      if (!source || typeof source !== 'object' || Array.isArray(source)) return { values, incomplete: true };
      const entries = Object.entries(source);
      if (entries.length > 512) incomplete = true;
      for (const [name, value] of entries.slice(0, 512)) {
        if (!/^[#$][^\u0000-\u001f]{1,255}$/.test(name)) { incomplete = true; continue; }
        try {
          const encoded = JSON.stringify(value);
          if (typeof encoded !== 'string' || encoded.length > 16384 || total + encoded.length > 49152) {
            incomplete = true;
            continue;
          }
          values[name] = JSON.parse(encoded);
          total += encoded.length;
        } catch { incomplete = true; }
      }
      return { values, incomplete };
    };
    const methods = {
      action: ['title', 'body', 'button', 'label', 'header', 'divider'],
      message: ['title', 'body', 'button1', 'button2'],
      modal: ['title', 'submitButton', 'label', 'header', 'divider', 'toggle', 'slider', 'dropdown', 'textField'],
    };
    if (!Object.hasOwn(methods, kind)) throw new TypeError('Use action, modal ou message.');
    const allowed = methods[kind];
    const calls = [];
    let incomplete = false;
    const proxy = new Proxy(form, {
      get(target, key) {
        const method = Reflect.get(target, key, target);
        if (typeof method !== 'function') return method;
        return (...args) => {
          if (key !== 'show') {
            const result = Reflect.apply(method, target, args);
            if (allowed.includes(key)) {
              try {
                if (calls.length >= 512) incomplete = true;
                else calls.push([key, JSON.parse(JSON.stringify(args))]);
              } catch { incomplete = true; }
            }
            return result === target ? proxy : result;
          }

          const capturedAt = Date.now();
          const id = capturedAt.toString(36) + '-' + Math.random().toString(36).slice(2);
          const emit = line => console.warn('[BUI-FORM:1] ' + id + ' ' + line);
          let attempted = false;
          try {
            // Escape Unicode for consistent byte length across logger encodings.
            const runtime = copyBindings(runtimeBindings);
            incomplete ||= runtime.incomplete;
            const payload = JSON.stringify({ kind, source, capturedAt, calls, incomplete, interfaceSource,
              runtimeBindings: runtime.values })
              .replace(/[^\u0020-\u007e]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
            if (payload.length <= 65536) {
              const total = Math.ceil(payload.length / 480);
              for (let i = 0; i < total; i++) {
                emit('open ' + (i + 1) + '/' + total + ' ' + payload.slice(i * 480, (i + 1) * 480));
              }
              attempted = true;
            } else emit('oversize');
          } catch { /* Diagnostics must not interrupt the add-on. */ }
          const close = () => {
            if (attempted) {
              try { emit('close'); } catch { /* Preserve the show's result. */ }
            }
          };
          try {
            const result = Reflect.apply(method, target, args);
            if (result && typeof result.then === 'function') result.then(close, close);
            else close();
            return result;
          } catch (error) {
            close();
            throw error;
          }
        };
      },
    });
    return proxy;
  }

  // Copy this function into a development Behavior Pack to snapshot an addon-owned HUD/screen.
  function traceBedrockUiSnapshot(source = '', interfaceSource, runtimeBindings) {
    const copyBindings = input => {
      const values = Object.create(null);
      let incomplete = false, total = 0;
      let source = input;
      if (typeof source === 'function') {
        try { source = source(); } catch { return { values, incomplete: true }; }
      }
      if (source == null) return { values, incomplete };
      if (!source || typeof source !== 'object' || Array.isArray(source)) return { values, incomplete: true };
      const entries = Object.entries(source);
      if (entries.length > 512) incomplete = true;
      for (const [name, value] of entries.slice(0, 512)) {
        if (!/^[#$][^\u0000-\u001f]{1,255}$/.test(name)) { incomplete = true; continue; }
        try {
          const encoded = JSON.stringify(value);
          if (typeof encoded !== 'string' || encoded.length > 16384 || total + encoded.length > 49152) {
            incomplete = true;
            continue;
          }
          values[name] = JSON.parse(encoded);
          total += encoded.length;
        } catch { incomplete = true; }
      }
      return { values, incomplete };
    };
    const id = 'ui-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    const emit = line => console.warn('[BUI-UI:1] ' + id + ' ' + line);
    let active = true;
    const refresh = () => {
      if (!active) return false;
      try {
        const capturedAt = Date.now(), runtime = copyBindings(runtimeBindings);
        const payload = JSON.stringify({ kind: 'ui', source, capturedAt, interfaceSource,
          runtimeBindings: runtime.values, incomplete: runtime.incomplete })
          .replace(/[^\u0020-\u007e]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
        if (payload.length > 65536) { emit('oversize'); return false; }
        const total = Math.ceil(payload.length / 480);
        for (let i = 0; i < total; i++) emit('open ' + (i + 1) + '/' + total + ' ' + payload.slice(i * 480, (i + 1) * 480));
        return true;
      } catch { /* Diagnostics must not interrupt the add-on. */ return false; }
    };
    refresh();
    return {
      refresh,
      close() {
        if (!active) return;
        active = false;
        try { emit('close'); } catch { /* Preserve the add-on. */ }
      },
    };
  }

  function parseFormRecords(records) {
    const pending = new Map();
    const captured = new Map();
    const interfaces = new Map();
    let oversized = false;
    for (const line of records) {
      const uiRecord = line.startsWith('ui:');
      const record = uiRecord ? line.slice(3) : line;
      const match = /^(?<id>[\w-]{1,48}) (?<op>close|oversize|open (?<part>\d{1,3})\/(?<total>\d{1,3}) (?<chunk>.*))$/.exec(record);
      if (!match) continue;
      const { id, op, part, total, chunk } = match.groups;
      const key = (uiRecord ? 'ui:' : 'form:') + id;
      if (op === 'oversize') {
        oversized = true;
        continue;
      }
      if (op === 'close') {
        pending.delete(key);
        if (captured.has(id)) captured.get(id).closed = true;
        if (interfaces.has(id)) interfaces.get(id).closed = true;
        continue;
      }
      const i = Number(part), count = Number(total);
      if (i < 1 || count > 137 || i > count || chunk.length > 480) continue;
      if (i === 1) pending.set(key, { count, parts: [] });
      const entry = pending.get(key);
      if (!entry || entry.count !== count || entry.parts.length !== i - 1) continue;
      entry.parts.push(chunk);
      if (i !== count) continue;
      pending.delete(key);
      try {
        const snapshot = JSON.parse(entry.parts.join(''));
        const isUi = uiRecord && snapshot.kind === 'ui';
        if ((!isUi && (uiRecord || !['action', 'modal', 'message'].includes(snapshot.kind)))
          || !Number.isSafeInteger(snapshot.capturedAt) || snapshot.capturedAt < 0
          || snapshot.capturedAt > 8.64e15
          || typeof snapshot.source !== 'string'
          || (isUi ? !snapshot.interfaceSource : !Array.isArray(snapshot.calls)
            || !snapshot.calls.every(row => Array.isArray(row) && typeof row[0] === 'string' && Array.isArray(row[1])))) continue;
        (isUi ? interfaces : captured).set(id, { ...snapshot, id, closed: false });
      } catch { /* A log line can be cut off by rotation or truncation. */ }
    }
    return { forms: [...captured.values()].reverse(), interfaces: [...interfaces.values()].reverse(), oversized };
  }

  function textValue(value, translate, depth = 0) {
    if (typeof value === 'string') return value;
    if (!value || typeof value !== 'object' || depth >= 20) return '';
    const childText = item => textValue(item, translate, depth + 1);
    if (typeof value.text === 'string') return value.text;
    if (Array.isArray(value.rawtext)) return value.rawtext.map(childText).join('');
    if (typeof value.translate === 'string') {
      const replacements = Array.isArray(value.with) ? value.with : value.with?.rawtext;
      return translate(value.translate, Array.isArray(replacements) ? replacements.map(childText) : []);
    }
    return '';
  }

  function snapshotBindings(snapshot, translate = key => key) {
    const text = value => textValue(value, translate);
    const values = {};
    const rows = [];
    const metadata = new Set(['title', 'body', 'submitButton']);
    for (const [name, args] of snapshot.calls) {
      const [label, typeArg, second, third, fourth] = args;
      if (metadata.has(name)) {
        const key = { title: '#title_text', body: '#form_text', submitButton: '#submit_text' }[name];
        values[key] = text(label);
        continue;
      }
      if (snapshot.kind === 'action' && ['button', 'label', 'divider', 'header'].includes(name)) {
        rows.push({ type: name, '#form_button_text': text(label), '#form_button_texture': typeof typeArg === 'string' ? typeArg : '' });
      }
      if (snapshot.kind === 'message' && ['button1', 'button2'].includes(name)) {
        rows.push({ type: 'button', '#form_button_text': text(label), '#form_button_texture': '' });
      }
      if (snapshot.kind === 'modal') {
        const control = { type: name === 'textField' ? 'input' : name, '#custom_text': text(label) };
        if (name === 'textField') {
          control['#custom_placeholder_text'] = text(typeArg);
          control['#custom_input_text'] = text(second?.defaultValue ?? second);
          control['#custom_input_enabled'] = true;
        } else if (name === 'toggle') {
          control['#custom_toggle_state'] = Boolean(typeArg?.defaultValue ?? (typeof typeArg === 'boolean' && typeArg));
          control['#custom_toggle_enabled'] = true;
        } else if (name === 'slider') {
          const step = third?.valueStep ?? (typeof third === 'number' ? third : 1);
          const min = typeof typeArg === 'number' ? typeArg : 0;
          const max = typeof second === 'number' ? second : min;
          const value = third?.defaultValue ?? fourth ?? min;
          const ratio = max > min ? (value - min) / (max - min) : 0;
          control['#custom_slider_steps'] = Math.max(1, Math.round((max - min) / (step > 0 ? step : 1)));
          control['#custom_slider_value'] = Math.max(0, Math.min(1, ratio));
          control['#custom_slider_text_value'] = String(value);
          control['#custom_slider_enabled'] = true;
        } else if (name === 'dropdown') {
          const options = Array.isArray(typeArg) ? typeArg.map(text) : [];
          control['#custom_dropdown_length'] = options.length;
          control['#custom_dropdown_options'] = options;
          control['#custom_dropdown_selected'] = second?.defaultValueIndex ?? (Number.isInteger(second) ? second : 0);
        } else if (!['label', 'divider', 'header'].includes(name)) continue;
        rows.push(control);
      }
    }
    const runtime = safeRuntimeBindings(snapshot.runtimeBindings);
    if (snapshot.kind === 'action') {
      const output = { ...runtime, ...values, '#form_type': 'long_form' };
      if (!Object.hasOwn(output, '#title_text')) output['#title_text'] = '';
      if (!Object.hasOwn(output, '#form_text')) output['#form_text'] = '';
      const controlsCaptured = snapshot.calls.some(([name]) => ['button', 'label', 'divider', 'header'].includes(name));
      if (controlsCaptured || !Object.hasOwn(output, '#form_button_contents')) output['#form_button_contents'] = rows.length;
      if (controlsCaptured || !Array.isArray(output['#form_buttons'])) output['#form_buttons'] = rows;
      return output;
    }
    if (snapshot.kind === 'modal') {
      const output = { ...runtime, ...values, '#form_type': 'custom_form' };
      if (!Object.hasOwn(output, '#title_text')) output['#title_text'] = '';
      if (!Object.hasOwn(output, '#submit_button_visible')) output['#submit_button_visible'] = true;
      const controlsCaptured = snapshot.calls.some(([name]) => !['title', 'submitButton'].includes(name));
      if (controlsCaptured || !Object.hasOwn(output, '#custom_form_length')) output['#custom_form_length'] = rows.length;
      if (controlsCaptured || !Array.isArray(output['#custom_form'])) output['#custom_form'] = rows;
      return output;
    }
    if (snapshot.kind === 'message') {
      const output = { ...runtime, ...values };
      if (!Object.hasOwn(output, '#form_type')) output['#form_type'] = 'long_form';
      const buttonsCaptured = snapshot.calls.some(([name]) => ['button1', 'button2'].includes(name));
      if (buttonsCaptured || !Object.hasOwn(output, '#form_button_contents')) output['#form_button_contents'] = rows.length;
      if (buttonsCaptured || !Array.isArray(output['#form_buttons'])) output['#form_buttons'] = rows;
      return output;
    }
    return { ...runtime, ...values };
  }

  function sameInterfaceSource(left, right) {
    const leftPack = String(left?.resourcePackId || '').trim().toLowerCase();
    const rightPack = String(right?.resourcePackId || '').trim().toLowerCase();
    if (!leftPack || leftPack !== rightPack || !Array.isArray(left?.version) || !Array.isArray(right?.version)
      || left.version.length !== right.version.length
      || left.version.some((part, index) => part !== right.version[index])) return false;
    const files = source => (Array.isArray(source.files) ? source.files : [source])
      .filter(entry => typeof entry?.file === 'string' && typeof entry?.root === 'string')
      .map(entry => ({ file: entry.file.replace(/\\/g, '/').toLowerCase(), root: entry.root }));
    const leftFiles = files(left), rightFiles = files(right);
    return leftFiles.some(a => rightFiles.some(b => a.file === b.file && a.root === b.root));
  }

  function sourceIdentity(source) {
    const files = Array.isArray(source?.files) ? source.files : [source];
    return JSON.stringify([source?.resourcePackId, source?.version, files.map(row => [row?.file, row?.root])]);
  }

  function worldImportBindings(relative, formSnapshot, uiSnapshot, translate = key => key) {
    const path = String(relative || '').replace(/\\/g, '/').toLowerCase();
    const isFormLayout = path === 'server_form.json' || path.endsWith('/server_form.json');
    if (isFormLayout && formSnapshot) {
      const formValues = snapshotBindings(formSnapshot, translate);
      if (!sameInterfaceSource(formSnapshot.interfaceSource, uiSnapshot?.interfaceSource)) {
        return { values: formValues, source: 'form', approximate: formSnapshot.kind === 'message' };
      }
      const uiValues = safeRuntimeBindings(uiSnapshot.runtimeBindings);
      const formRuntimeKeys = new Set(Object.keys(safeRuntimeBindings(formSnapshot.runtimeBindings)));
      const calls = new Set((formSnapshot.calls || []).map(([name]) => name));
      const controls = formSnapshot.kind === 'action'
        ? ['button', 'label', 'divider', 'header']
        : formSnapshot.kind === 'message' ? ['button1', 'button2']
          : ['label', 'header', 'divider', 'toggle', 'slider', 'dropdown', 'textField'];
      for (const [names, keys] of [
        [['title'], ['#title_text']],
        [['body'], ['#form_text']],
        [['submitButton'], ['#submit_text']],
      ]) {
        if (!names.some(name => calls.has(name))) {
          for (const key of keys) {
            if (!formRuntimeKeys.has(key) && Object.hasOwn(uiValues, key)) delete formValues[key];
          }
        }
      }
      if (!controls.some(name => calls.has(name))) {
        const keys = formSnapshot.kind === 'modal'
          ? ['#custom_form_length', '#custom_form']
          : ['#form_button_contents', '#form_buttons'];
        for (const key of keys) {
          if (!formRuntimeKeys.has(key) && Object.hasOwn(uiValues, key)) delete formValues[key];
        }
      }
      if (!calls.has('submitButton') && !formRuntimeKeys.has('#submit_button_visible')
        && Object.hasOwn(uiValues, '#submit_button_visible')) {
        delete formValues['#submit_button_visible'];
      }
      return {
        values: { ...uiValues, ...formValues }, source: 'form+ui',
        approximate: formSnapshot.kind === 'message',
      };
    }
    return { values: safeRuntimeBindings(uiSnapshot?.runtimeBindings), source: 'ui', approximate: false };
  }

  function staticFormRoot(form) {
    if (form?.type === 'ActionFormData' || form?.type === 'MessageFormData') return 'long_form';
    if (form?.type === 'ModalFormData') return 'custom_form';
    return null;
  }

  function staticFormSnapshot(form) {
    const source = form?.staticValues;
    if (!source || !Array.isArray(source.controls)) throw Error('O formulário não contém valores analisáveis.');
    const kind = ({ActionFormData: 'action', ModalFormData: 'modal', MessageFormData: 'message'})[form.type];
    if (!kind) throw Error('Tipo de formulário estático desconhecido.');
    const calls = [];
    const dynamicFields = [];
    if (kind === 'message') dynamicFields.push('mapeamento de MessageFormData para long_form não confirmado no jogo');
    const fallback = (field, label, allowPartial = true) => {
      if (field?.known) return field.value;
      dynamicFields.push(label);
      if (allowPartial && field?.partial !== undefined) return field.partial;
      return `[${label} dinâmico não capturado]`;
    };
    if (source.title) calls.push(['title', [fallback(source.title, 'Título')]]);
    if (source.body) calls.push(['body', [fallback(source.body, 'Body')]]);
    let expanded = 0;
    for (const control of source.controls) {
      if (!control) continue;
      const args = Array.isArray(control.args) ? control.args : [];
      const count = control.repeated ? (Number.isInteger(control.repeatCount) ? Math.max(0, control.repeatCount) : 1) : 1;
      if (control.repeated && control.repeatCount == null) dynamicFields.push('quantidade de botões');
      const limit = Math.min(count, 512 - expanded);
      for (let index = 0; index < limit; index++) {
        const iterationArgs = control.iterations?.[index] || args;
        const normalized = iterationArgs.map((field, argIndex) => {
          if (field?.known) return field.value;
          const name = control.type === 'button' && argIndex === 0
            ? `Botão ${expanded + index + 1}`
            : `${control.type} ${argIndex + 1}`;
          if (control.type === 'button' && argIndex === 1) {
            if (!field?.known) dynamicFields.push(`ícone do botão ${expanded + index + 1}`);
            return field?.known ? field.value : '';
          }
          return fallback(field, name, !(control.type === 'button' && argIndex === 0));
        });
        calls.push([control.type, normalized]);
      }
      expanded += limit;
    }
    return {
      kind, calls, incomplete: dynamicFields.length > 0,
      source: `Análise estática · ${form.file}${form.line ? `:${form.line}` : ''}`,
      static: true, dynamicFields: [...new Set(dynamicFields)],
      staticSource: {file: form.file, line: form.line || null, function: form.id},
    };
  }

  function staticFormBindings(form, translate = key => key) {
    const snapshot = staticFormSnapshot(form);
    return {
      snapshot,
      values: snapshotBindings(snapshot, translate),
      dynamicFields: snapshot.dynamicFields,
      exact: snapshot.dynamicFields.length === 0,
    };
  }

  function safeRuntimeBindings(value) {
    const values = Object.create(null);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return values;
    let total = 0;
    for (const [name, item] of Object.entries(value).slice(0, 512)) {
      if (!/^[#$][^\u0000-\u001f]{1,255}$/.test(name)) continue;
      try {
        const encoded = JSON.stringify(item);
        if (typeof encoded !== 'string' || encoded.length > 16384 || total + encoded.length > 49152) continue;
        values[name] = JSON.parse(encoded);
        total += encoded.length;
      } catch { /* Ignore a malformed value without losing valid bindings. */ }
    }
    return values;
  }

  function logicalSize(windowSize, scale) {
    if (windowSize?.minimized) throw Error('Restaure a janela do Minecraft para usar suas dimensões.');
    if (!Number.isFinite(scale) || scale <= 0) throw Error('Informe um fator GUI positivo.');
    const dimensions = [windowSize.width, windowSize.height].map(value => Math.round(value / scale));
    if (dimensions.some(value => !Number.isInteger(value) || value < 64 || value > 4096)) {
      throw Error('A área lógica precisa ficar entre 64 e 4096 em cada eixo.');
    }
    return dimensions;
  }
  function usableGameWindow(row) {
    return !!row && !row.minimized && [row.width,row.height].every(value => Number.isFinite(value) && value >= 64);
  }

  function customViewportSize(width, height, cssScale) {
    if (!Number.isFinite(cssScale) || cssScale <= 0) throw Error('Informe uma escala válida para o preview.');
    return logicalSize({ width: width / cssScale, height: height / cssScale }, 1);
  }

  function currentLinkedForm(forms, now = Date.now()) {
    const form = currentActiveForm(forms, now);
    if (!form) return null;
    const source = form.interfaceSource;
    const validFile = entry => entry && typeof entry.file === 'string' &&
      typeof entry.root === 'string' && entry.root.length <= 256;
    const files = Array.isArray(source?.files) ? source.files : [source];
    return form.kind !== 'message' && !form.incomplete && source &&
      typeof source.resourcePackId === 'string' && Array.isArray(source.version) &&
      files.length > 0 && files.length <= 32 && files.every(validFile) ? form : null;
  }

  function currentActiveForm(forms, now = Date.now()) {
    // Never guess when pending forms could belong to different players.
    const pending = forms.filter(form => !form.closed && !form.incomplete && form.kind !== 'message'
      && form.capturedAt <= now + 5000 && now - form.capturedAt <= 15 * 60 * 1000);
    return pending.length === 1 ? pending[0] : null;
  }

  function currentLinkedUi(snapshots, now = Date.now()) {
    const active = snapshots.filter(snapshot => !snapshot.closed && !snapshot.incomplete
      && snapshot.kind === 'ui' && snapshot.capturedAt <= now + 5000
      && now - snapshot.capturedAt <= 30_000 && snapshot.interfaceSource
      && typeof snapshot.interfaceSource.resourcePackId === 'string'
      && Array.isArray(snapshot.interfaceSource.version));
    if (active.length !== 1) return null;
    const snapshot = active[0];
    const files = Array.isArray(snapshot.interfaceSource.files) ? snapshot.interfaceSource.files : [snapshot.interfaceSource];
    const validFile = entry => entry && typeof entry.file === 'string' && entry.file.length <= 512
      && typeof entry.root === 'string' && entry.root.length > 0 && entry.root.length <= 256;
    return files.length > 0 && files.length <= 32 && files.every(validFile) ? snapshot : null;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { traceBedrockForm, traceBedrockUiSnapshot, parseFormRecords, snapshotBindings,
      staticFormSnapshot, staticFormBindings, staticFormRoot, worldImportBindings, logicalSize, customViewportSize, currentActiveForm,
      currentLinkedForm, currentLinkedUi, safeRuntimeBindings, usableGameWindow };
    return;
  }

  window.__installFormCapture = host => {
    const menu = document.getElementById('studio-menu-file');
    const container = menu?.querySelector('.studio-menu-panel') || document.querySelector('.commands');
    if (!container || document.getElementById('studio-form-capture')) return;
    const screens = [
      ['ui/inventory_screen.json', 'Inventário e bancada (Classic)'],
      ['ui/inventory_screen_pocket.json', 'Inventário (Pocket)'],
      ['ui/chest_screen.json', 'Baú'],
      ['ui/furnace_screen.json', 'Fornalha (Classic)'],
      ['ui/furnace_screen_pocket.json', 'Fornalha (Pocket)'],
      ['ui/brewing_stand_screen.json', 'Suporte de poções'],
      ['ui/stonecutter_screen.json', 'Cortador de pedras'],
      ['ui/smithing_table_2_screen.json', 'Bancada de ferraria'],
      ['ui/hud_screen.json', 'HUD e Action Bar'],
      ['ui/pause_screen.json', 'Pausa'],
      ['ui/server_form.json', 'Formulário do servidor'],
    ];
    let worldSelected = false;
    const element = (tag, text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      return node;
    };
    const button = (text, run) => {
      const node = element('button', text);
      node.type = 'button';
      node.onclick = run;
      return node;
    };
    const open = () => {
      const dialog = element('dialog');
      dialog.className = 'symbol-browser';
      dialog.setAttribute('aria-label', 'Importar menu aberto do Minecraft');
      const status = element('p', 'Lendo Content Log…');
      status.setAttribute('role', 'status');
      const forms = element('select');
      forms.setAttribute('aria-label', 'Formulário registrado');
      const candidates = element('select');
      candidates.setAttribute('aria-label', 'Arquivo de formulário no workspace');
      const list = element('ol');
      const fields = element('p');
      const payload = element('textarea');
      payload.readOnly = true;
      payload.rows = 9;
      payload.setAttribute('aria-label', 'Dados originais capturados');
      const selectedSources = new Map();
      let snapshots = [];
      let interfaceSnapshots = [];
      let refreshTimer = 0;
      let refreshInFlight = false;
      let staticForms = [];
      let staticFolder = '';
      let sourceChoice = null;
      let openingSource = false;
      const current = () => snapshots.find(form => form.id === forms.value);
      const currentInterface = () => interfaceSnapshots.find(snapshot => snapshot.id === uiSnapshots.value);
      const currentStatic = () => staticForms.find(form => form.id === staticFormsSelect.value);

      const staticFormsSelect = element('select');
      staticFormsSelect.setAttribute('aria-label', 'Formulário encontrado nos scripts do Behavior Pack');
      const staticStatus = element('p', 'A análise estática lê o código sem executá-lo.');
      staticStatus.setAttribute('role', 'status');
      const staticFields = element('p');
      const staticList = element('ol');

      function updateInterface() {
        const snapshot = currentInterface();
        openUiButton.disabled = !snapshot;
        if (!snapshot) {
          uiFields.textContent = 'Nenhum snapshot de UI do addon no Content Log.';
          if (!current()) payload.value = '';
          return;
        }
        const files = Array.isArray(snapshot.interfaceSource?.files) ? snapshot.interfaceSource.files : [snapshot.interfaceSource];
        const names = files.map(row => `${row.file} · ${row.root}`).join(' | ');
        const count = Object.keys(safeRuntimeBindings(snapshot.runtimeBindings)).length;
        uiFields.textContent = `${snapshot.source || 'UI do addon'} · ${names} · ${count} binding(s) · ${snapshot.closed ? 'fechada' : 'registrada'}${snapshot.incomplete ? ' · Captura parcial: alguns bindings foram omitidos' : ''}`;
        if (!current()) payload.value = JSON.stringify(snapshot, null, 2);
      }

      function update() {
        const snapshot = current();
        list.replaceChildren();
        payload.value = snapshot ? JSON.stringify(snapshot, null, 2) : '';
        const file = host.assets.files?.find(row => row.relative?.toLowerCase() === 'ui/server_form.json');
        selectedSources.clear();
        const active = host.getDocument();
        const currentFile = active?.path && active.data?.namespace === 'server_form'
          ? { path: active.path, relative: active.name, role: 'aberto' } : null;
        const sources = [currentFile, file, ...(host.assets.documents || []).filter(data => data.namespace === 'server_form')
          .map(data => host.assets.documentSources?.get(data))].filter(Boolean);
        for (const source of sources) selectedSources.set(source.path, source);
        const earlier = candidates.value;
        candidates.replaceChildren(new Option('Selecione o layout do pack em uso', ''),
          ...[...selectedSources].map(([path, row]) => new Option(`${row.role || 'pack'} · ${row.relative}`, path)));
        if (selectedSources.has(earlier)) candidates.value = earlier;
        else if (selectedSources.size === 1) candidates.selectedIndex = 1;
        const linked = snapshot?.interfaceSource != null;
        apply.textContent = linked ? 'Abrir layout registrado e aplicar dados' : 'Abrir JSON UI e aplicar dados';
        apply.disabled = !snapshot || (!linked && !selectedSources.has(candidates.value));
        if (!snapshot) {
          staticPanel.open = true;
          fields.textContent = 'Nenhuma captura de runtime neste Content Log. Leia os scripts do Behavior Pack para listar valores estáticos.';
          updateStatic();
          return;
        }
        const translate = (...args) => host.assets.translate(...args);
        const caption = snapshot.calls.findLast(([name]) => name === 'body');
        fields.textContent = [
          snapshot.kind, snapshot.source, caption && textValue(caption[1][0], translate),
          snapshot.closed ? 'Encerrado no jogo' : 'Aguardando resposta no jogo',
          snapshot.interfaceSource == null ? 'Origem do layout não registrada' : 'Origem do layout fornecida pelo addon',
          snapshot.incomplete ? 'Captura parcial' : '',
          snapshot.kind === 'message' ? 'preview aproximado em long_form; confira no jogo' : '',
        ].filter(Boolean).join(' · ');
        for (const [key, args] of snapshot.calls) {
          if (['title', 'body', 'submitButton'].includes(key)) continue;
          list.append(element('li', `${key} · ${textValue(args[0], translate)}`));
        }
        updateStatic();
      }

      function staticText(field) {
        if (!field) return 'não declarado';
        const translate = (...args) => host.assets.translate(...args);
        if (field.known) return textValue(field.value, translate) || '(vazio)';
        if (field.partial !== undefined) return `${textValue(field.partial, translate) || 'valor calculado em runtime'} · parcial`;
        return 'valor calculado em runtime';
      }

      function updateStatic() {
        const form = currentStatic();
        staticList.replaceChildren();
        staticApply.disabled = !form || !selectedSources.has(candidates.value);
        if (!form) {
          staticFields.textContent = 'Selecione um formulário analisado para conferir title, body e botões.';
          return;
        }
        const title = form.staticValues?.title;
        const body = form.staticValues?.body;
        const controls = form.staticValues?.controls || [];
        const buttonCount = controls.reduce((sum, control) => sum + (control?.type === 'button'
          ? (control.repeated && Number.isInteger(control.repeatCount) ? control.repeatCount : 1) : 0), 0);
        const exactCount = !form.staticValues?.dynamicControlCount;
        const location = `${form.file.split(/[\\/]/).at(-1)}:${form.line || '?'}`;
        staticFields.textContent = `${form.kind} · ${location} · title: ${staticText(title)} · body: ${staticText(body)} · ${exactCount ? buttonCount : 'quantidade variável'} botão(ões)`;
        staticList.append(element('li', `Title: ${staticText(title)}`), element('li', `Body: ${staticText(body)}`));
        let index = 0;
        for (const control of controls) {
          if (!control || control.type !== 'button') continue;
          const field = control.args?.[0];
          const count = control.repeated ? (Number.isInteger(control.repeatCount) ? Math.min(control.repeatCount, 100) : 1) : 1;
          for (let repeat = 0; repeat < count && index < 100; repeat++, index++) {
            staticList.append(element('li', field?.known
              ? textValue(field.value, (...args) => host.assets.translate(...args))
              : `Botão ${index + 1}: texto dinâmico não capturado`));
          }
        }
        if (form.staticValues?.dynamicControlCount) staticList.append(element('li', 'O script gera uma quantidade variável de controles; a contagem atual só é conhecida em runtime.'));
        const result = staticFormBindings(form, (...args) => host.assets.translate(...args));
        if (!current()) payload.value = JSON.stringify({source: result.snapshot.source, values: result.values, dynamicFields: result.dynamicFields}, null, 2);
      }

      async function scanBehaviorPack() {
        scanFormsButton.disabled = true;
        staticStatus.textContent = 'Selecione a pasta do Behavior Pack…';
        try {
          const testBridge = window.studio.testMode ? window.studioTest?.formCapture : null;
          const source = testBridge?.folder ? await testBridge.folder() : await window.studio.folder();
          if (!source) { staticStatus.textContent = 'Seleção cancelada.'; return; }
          staticFolder = source.root || source.label || '';
          const analyzer = window.__installAddonFlow?.();
          if (!analyzer || !window.acorn) throw Error('O analisador AST ainda não carregou.');
          const candidates = (source.files || []).filter(file => /\.(?:js|mjs|cjs)$/i.test(file.relative || file.path)
            && !/(^|[/\\])(node_modules|\.git|dist|build|vendor|lib)([/\\]|$)/i.test(file.relative || file.path)).slice(0, 200);
          if (!candidates.length) throw Error('Nenhum arquivo JavaScript encontrado nessa pasta.');
          const scripts = [];
          for (let i = 0; i < candidates.length; i += 4) {
            const rows = await Promise.all(candidates.slice(i, i + 4).map(async file => {
              const result = testBridge?.read ? await testBridge.read(file.path) : await window.studio.read(file.path);
              return {...file, text: result.text};
            }));
            scripts.push(...rows.filter(file => file.text.length <= 2 * 1024 * 1024));
            staticStatus.textContent = `Lendo scripts do Behavior Pack ${Math.min(i + 4, candidates.length)}/${candidates.length}…`;
          }
          const result = analyzer.analyze(scripts);
          staticForms = result.forms.slice(0, 1000);
          staticFormsSelect.replaceChildren(new Option('Selecione um formulário estático', ''), ...staticForms.map(form => {
            const title = form.staticValues?.title?.known
              ? textValue(form.staticValues.title.value, (...args) => host.assets.translate(...args))
              : form.variable;
            const label = `${form.kind} · ${title || form.variable} · ${form.file.split(/[\\/]/).at(-1)}:${form.line || '?'}`;
            return new Option(label, form.id);
          }));
          staticFormsSelect.value = staticForms[0]?.id || '';
          staticStatus.textContent = `${staticForms.length} formulário(s) analisado(s) · ${scripts.length}/${candidates.length} scripts lidos · ${result.errors.length} arquivo(s) com erro · ${staticFolder}`;
          updateStatic();
        } catch (error) {
          staticForms = [];
          staticFormsSelect.replaceChildren(new Option('Selecione um formulário estático', ''));
          staticStatus.textContent = error.message;
          updateStatic();
        } finally {
          scanFormsButton.disabled = false;
        }
      }

      async function refresh(auto = false) {
        if (refreshInFlight || openingSource || !dialog.open) return;
        refreshInFlight = true;
        refreshButton.disabled = true;
        try {
          const log = await window.studio.readMinecraftForms();
          const result = parseFormRecords(log?.records || []);
          snapshots = result.forms;
          interfaceSnapshots = result.interfaces;
          const previous = forms.value;
          const previousUi = uiSnapshots.value;
          forms.replaceChildren(...snapshots.map(snapshot => {
            const title = snapshot.calls.findLast(([name]) => name === 'title');
            const label = title ? textValue(title[1][0], (...args) => host.assets.translate(...args)) : '';
            return new Option(`${label || snapshot.kind} · ${new Date(snapshot.capturedAt).toLocaleTimeString()}${snapshot.closed ? ' · encerrado' : ''}`, snapshot.id);
          }));
          forms.value = snapshots.some(row => row.id === previous) ? previous
            : (snapshots.find(row => !row.closed) || snapshots[0])?.id || '';
          uiSnapshots.replaceChildren(...interfaceSnapshots.map(snapshot => {
            const sourceFiles = Array.isArray(snapshot.interfaceSource?.files)
              ? snapshot.interfaceSource.files : [snapshot.interfaceSource];
            const name = sourceFiles[0]?.file || 'UI do addon';
            return new Option(`${name} · ${new Date(snapshot.capturedAt).toLocaleTimeString()}${snapshot.closed ? ' · encerrada' : ''}`, snapshot.id);
          }));
          uiSnapshots.value = interfaceSnapshots.some(row => row.id === previousUi) ? previousUi
            : (interfaceSnapshots.find(row => !row.closed) || interfaceSnapshots[0])?.id || '';
          update();
          updateInterface();
          if (sourceChoice) {
            if (selectedSourceSnapshot() && sourceChoice.node.parentNode === status) return;
            sourceChoice = null;
          }
          status.textContent = log
            ? `${log.logName} · ${snapshots.length} formulário(s) · ${interfaceSnapshots.length} UI(s)${log.truncated ? ' · últimas linhas' : ''}${result.oversized ? ' · captura grande demais para o log' : ''}`
            : 'Content Log não encontrado. Ative o registro em arquivo nas configurações de Criador do Minecraft.';
          if (auto) {
            const linkedForm = currentLinkedForm(snapshots);
            const linkedUi = currentLinkedUi(interfaceSnapshots);
            const recentUi = interfaceSnapshots.filter(row => !row.closed && row.capturedAt <= Date.now() + 5000
              && Date.now() - row.capturedAt <= 30_000);
            const activeForms = snapshots.filter(row => !row.closed && row.capturedAt <= Date.now() + 5000
              && Date.now() - row.capturedAt <= 15 * 60 * 1000);
            const gameWindows = await window.studio.minecraftWindowSizes().catch(() => []);
            if (linkedForm && !recentUi.length && activeForms.length === 1) await openLinked(linkedForm, 'form');
            else if (linkedUi && !activeForms.length && recentUi.length === 1) await openLinked(linkedUi, 'ui');
            else if (!recentUi.length && activeForms.length === 1 && activeForms[0].interfaceSource == null) {
              status.textContent = 'Dados do formulário registrados sem origem do layout. Confira os dados capturados e escolha o JSON UI para aplicar.';
            }
            else if (gameWindows.length && !activeForms.length && !recentUi.length) {
              status.textContent = 'Minecraft está aberto, mas esta tela não publicou arquivo ou bindings no Content Log. A busca por mundo/menu lista candidatos; não confirma sozinha qual tela está ativa.';
            } else if (activeForms.length + recentUi.length > 1) {
              status.textContent = 'Mais de uma tela foi registrada. Escolha a captura de formulário ou HUD e, se necessário, o arquivo JSON UI.';
            }
          }
        } catch (error) {
          status.textContent = error.message;
        } finally {
          refreshButton.disabled = false;
          refreshInFlight = false;
        }
      }

      async function openLinked(snapshot, captureType = 'form') {
        if (openingSource) return;
        openingSource = true;
        try {
          await resolveLinked(snapshot, captureType);
        } finally {
          openingSource = false;
        }
      }

      function selectedSourceSnapshot() {
        if (!sourceChoice) return null;
        const records = sourceChoice.captureType === 'ui' ? interfaceSnapshots : snapshots;
        return records.find(row => row.id === sourceChoice.id && row.closed === sourceChoice.closed &&
          sourceIdentity(row.interfaceSource) === sourceChoice.identity);
      }

      async function resolveLinked(snapshot, captureType) {
        sourceChoice = null;
        status.textContent = 'Localizando o pack e o controle raiz registrados pelo addon…';
        const resolved = await window.studio.capturedUiSource(snapshot.interfaceSource);
        if (!dialog.open) return;
        const results = Array.isArray(resolved?.files) ? resolved.files : (resolved ? [resolved] : []);
        if (!results.length) {
          status.textContent = 'O pack ou o arquivo registrado pelo addon não foi encontrado nessa versão. Confira UUID, versão e caminho.';
          return;
        }
        const declared = snapshot.interfaceSource?.files?.length ?? 1;
        if (declared > 1 || results.length > 1) {
          const choice = element('select');
          choice.setAttribute('aria-label', 'JSON UI registrada pelo addon');
          choice.append(...results.map((entry, index) =>
            new Option((entry.file?.relative || entry.file?.name || entry.candidate.path)
              + ' · ' + entry.candidate.root, String(index))));
          const openChoice = button('Abrir tela selecionada', async () => {
            const latest = selectedSourceSnapshot();
            if (openingSource || !latest || latest.id !== snapshot.id || !dialog.open) return;
            openingSource = true;
            openChoice.disabled = true;
            try {
              await openResolved(latest, results[Number(choice.value)], captureType);
            } catch (error) {
              sourceChoice = null;
              status.textContent = error.message;
            } finally {
              openChoice.disabled = false;
              openingSource = false;
            }
          });
          const node = element('span');
          node.append('Mais de uma tela foi registrada. Escolha a UI correspondente: ', choice, openChoice);
          if (resolved?.missing?.length) {
            node.append(element('br'), element('span', 'Arquivos registrados não encontrados: ' +
              resolved.missing.map(row => row.file).join(', ')));
          }
          sourceChoice = {id: snapshot.id, identity: sourceIdentity(snapshot.interfaceSource), closed: snapshot.closed, captureType, node};
          status.replaceChildren(node);
          return;
        }
        await openResolved(snapshot, results[0], captureType);
      }

      async function openResolved(snapshot, result, captureType = 'form') {
        await host.prepareOpen(async () => {
          if (!host.assets.sources?.has(result.source.id)) await host.openFolder(result.source, { follow: false });
          if (host.getDocument()?.path !== result.file.path) host.addDocument(result.file);
          if (host.getDocument()?.path !== result.file.path) throw Error('O arquivo registrado não está ativo.');
          const root = document.getElementById('root');
          const option = [...(root?.options || [])].find(item => item.value === result.candidate.root ||
            item.value.split('@')[0] === result.candidate.root);
          if (!option) throw Error('O controle raiz registrado não está disponível na aba.');
          root.value = option.value;
          root.dispatchEvent(new Event('change', { bubbles: true }));
          const values = captureType === 'ui' ? safeRuntimeBindings(snapshot.runtimeBindings)
            : snapshotBindings(snapshot, (...args) => host.assets.translate(...args));
          if (Object.keys(values).length) host.simulator.applyValues(values, { scenario: true });
          host.interactions?.reset();
          host.render();
          host.simulator.renderList();
          document.getElementById('split')?.click();
        });
        dialog.close();
        const feedback = document.getElementById('status');
        if (feedback) feedback.textContent = (captureType === 'ui' ? 'Snapshot de UI importado' : 'Formulário importado')
          + ' pelo registro do addon · ' + result.candidate.packTitle;
      }

      async function applyFormToCandidate(snapshot, candidate) {
        if (!snapshot || !candidate) return;
        const values = snapshotBindings(snapshot, (...args) => host.assets.translate(...args));
        await host.prepareOpen(async () => {
          if (host.getDocument()?.path !== candidate.path) {
            host.addDocument(await window.studio.read(candidate.path));
          }
          if (host.getDocument()?.path !== candidate.path) throw Error('O arquivo selecionado não está ativo.');
          host.simulator.applyValues(values, { scenario: true });
          host.interactions?.reset();
          host.render();
          host.simulator.renderList();
        });
        dialog.close();
        const feedback = document.getElementById('status');
        if (feedback) feedback.textContent = 'Dados capturados aplicados ao layout escolhido manualmente.';
      }

      const apply = button('Abrir JSON UI e aplicar dados', async () => {
        const snapshot = current();
        const candidate = selectedSources.get(candidates.value);
        if (openingSource) return;
        if (!snapshot || (snapshot.interfaceSource == null && !candidate)) {
          status.textContent = 'Selecione o formulário e o arquivo do pack.';
          return;
        }
        apply.disabled = true;
        try {
          if (snapshot.interfaceSource != null) await openLinked(snapshot);
          else {
            openingSource = true;
            await applyFormToCandidate(snapshot, candidate);
          }
        } catch (error) {
          status.textContent = error.message;
        } finally {
          openingSource = false;
          apply.disabled = false;
        }
      });
      const scanFormsButton = button('Ler scripts do Behavior Pack…', scanBehaviorPack);
      const staticApply = button('Aplicar formulário analisado', async () => {
        const form = currentStatic();
        const candidate = selectedSources.get(candidates.value);
        if (!form || !candidate) {
          staticStatus.textContent = 'Selecione um formulário e um arquivo JSON UI do pack.';
          return;
        }
        staticApply.disabled = true;
        try {
          const result = staticFormBindings(form, (...args) => host.assets.translate(...args));
          await host.prepareOpen(async () => {
            if (host.getDocument()?.path !== candidate.path) host.addDocument(await window.studio.read(candidate.path));
            if (host.getDocument()?.path !== candidate.path) throw Error('O arquivo JSON UI selecionado não está ativo.');
            const root = document.getElementById('root');
            const rootName = staticFormRoot(form);
            const option = rootName && [...(root?.options || [])].find(item => item.value === rootName || item.value.split('@')[0] === rootName);
            if (option) { root.value = option.value; root.dispatchEvent(new Event('change', {bubbles: true})); }
            host.simulator.applyValues(result.values, {scenario: true});
            host.interactions?.reset();
            host.render();
            host.simulator.renderList();
          });
          dialog.close();
          const feedback = document.getElementById('status');
          if (feedback) feedback.textContent = result.exact
            ? `Formulário importado por análise estática · ${candidate.relative}`
            : `Prévia parcial · ${result.dynamicFields.join(', ')} dependem do runtime do addon.`;
        } catch (error) {
          staticStatus.textContent = error.message;
        } finally {
          staticApply.disabled = false;
        }
      });
      staticApply.disabled = true;
      const staticPanel = element('details');
      staticPanel.append(element('summary', 'Sem dados no Content Log? Analisar scripts do Behavior Pack'),
        element('p', 'A leitura é estática e não executa o addon. Valores literais e traduções recuperáveis entram no preview; textos calculados com jogador, inventário ou estado do mundo ficam marcados como dinâmicos.'),
        scanFormsButton, staticStatus, staticFormsSelect, staticFields, staticList, staticApply);
      const refreshButton = button('Ler Content Log', () => refresh());
      const uiSnapshots = element('select');
      uiSnapshots.setAttribute('aria-label', 'HUD ou UI capturada no jogo');
      const uiFields = element('p');
      const openUiButton = button('Abrir UI capturada', async () => {
        const snapshot = currentInterface();
        if (!snapshot) return;
        try {
          await openLinked(snapshot, 'ui');
        } catch (error) {
          status.textContent = error.message;
        }
      });
      openUiButton.disabled = true;
      const help = element('details');
      const code = element('textarea');
      code.readOnly = true;
      code.rows = 12;
      code.setAttribute('aria-label', 'Código para cópia de desenvolvimento');
      code.value = 'export ' + traceBedrockForm.toString() + '\n\nexport ' + traceBedrockUiSnapshot.toString();
      help.append(element('summary', 'Instrumentar um Behavior Pack de teste'),
        element('p', 'Copie o código para form-capture.js. Importe traceBedrockForm e envolva o construtor do formulário, por exemplo traceBedrockForm(new ActionFormData(), "action", "scripts/menu.js"). Ative Content Log em arquivo e abra o formulário no jogo.'),
        element('p', 'Para HUD/Action Bar ou outra UI do addon, use traceBedrockUiSnapshot com UUID, versão, arquivo e controle raiz; chame refresh() quando os bindings mudarem e close() ao ocultar. Passe um callback com os valores reais do addon. O Minecraft não entrega bindings vanilla ao Content Log.'),
        code);
      const raw = element('details');
      raw.append(element('summary', 'Dados originais do script'), payload);
      const lookup = element('details');
      const screen = element('select'), found = element('select');
      const screenSearch = element('input');
      screenSearch.type = 'search';
      screenSearch.placeholder = 'Filtrar telas por arquivo ou pack…';
      screenSearch.setAttribute('aria-label', 'Filtrar telas JSON UI');
      const worldStatus = element('p');
      worldStatus.setAttribute('aria-live', 'polite');
      screen.setAttribute('aria-label', 'Menu aberto no jogo');
      screen.append(...screens.map(([path, label]) => new Option(label, path)));
      let screenCatalog = [...screen.options].map(option => ({ relativePath: option.value, label: option.textContent, sources: [] }));
      found.setAttribute('aria-label', 'Arquivo encontrado na pilha do mundo');
      let matches = [];
      function populateWorld(result) {
        matches = result.candidates || [];
        const descriptions = {
          unique_world_candidate: 'Um pack registrado fornece este arquivo.',
          ambiguous_world_candidates: 'Vários packs fornecem este arquivo. Confira a prioridade no jogo.',
          incomplete_world_stack: 'Há registros de packs indisponíveis ou ambíguos.',
          vanilla_fallback: 'Arquivo encontrado na biblioteca vanilla local.',
          unavailable: 'Nenhum arquivo local correspondente.',
        };
        worldStatus.textContent = [descriptions[result.status], result.issues?.length && `${result.issues.length} registro(s) a conferir.`].filter(Boolean).join(' ');
        found.replaceChildren(new Option('Selecione o arquivo de origem', ''), ...matches.map(candidate =>
          new Option(candidate.source === 'vanilla' ? 'Biblioteca Vanilla' : `${candidate.packTitle} · registro ${candidate.stackIndex + 1}`, candidate.path)));
        if (matches.length === 1 || result.status === 'unique_world_candidate') found.selectedIndex = 1;
      }
      function populateScreenCatalog(result, preferred = '') {
        const discovered = Array.isArray(result?.screens) ? result.screens : [];
        screenCatalog = discovered;
        screenSearch.value = '';
        worldStatus.textContent = discovered.length
          ? result?.sourceScope === 'vanilla_only'
            ? `${discovered.length} telas da biblioteca vanilla local. A lista ajuda a abrir o arquivo, mas não confirma qual está ativo no jogo.`
            : `${discovered.length} arquivo(s) JSON UI encontrados na biblioteca vanilla e nos packs registrados do mundo. Isso não confirma qual está ativo no momento.`
          : `Nenhum JSON UI local foi catalogado${result?.issues?.length ? ` · ${result.issues.length} problema(s) de leitura` : ''}. Instale a biblioteca vanilla ou selecione um mundo com arquivos JSON UI.`;
        renderScreenOptions(preferred);
      }
      async function discoverLocalScreens() {
        chooseWorld.disabled = screen.disabled = screenSearch.disabled = true;
        lookup.open = true;
        worldStatus.textContent = 'Procurando arquivos JSON UI locais…';
        try {
          const catalog = await window.studio.worldUiSource({ action: 'list' });
          if (!dialog.open) return;
          populateScreenCatalog(catalog);
          worldSelected = Boolean(catalog?.screens?.length || catalog?.world);
        } catch (error) {
          if (!dialog.open) return;
          screenCatalog = [];
          worldSelected = false;
          renderScreenOptions('');
          worldStatus.textContent = `Não foi possível consultar os arquivos locais: ${error.message}`;
        } finally {
          if (dialog.open) {
            chooseWorld.disabled = screen.disabled = screenSearch.disabled = false;
            openWorld.disabled = !screen.value || !matches.length;
          }
        }
      }
      function renderScreenOptions(preferred = screen.value) {
        const query = screenSearch.value.trim().toLocaleLowerCase();
        const rows = screenCatalog.filter(row => !query || `${row.relativePath} ${(row.sources || []).map(source => source.packTitle || source.source).join(' ')}`
          .toLocaleLowerCase().includes(query));
        const shown = rows.slice(0, 250);
        const selected = rows.find(row => row.relativePath === preferred);
        if (selected && !shown.includes(selected)) shown[shown.length - 1] = selected;
        const options = [new Option('Selecione uma tela JSON UI', ''), ...shown.map(row => {
          const origins = (row.sources || []).map(source => source.source === 'vanilla'
            ? 'Vanilla' : `${source.packTitle || 'Pack do mundo'} · registro ${Number(source.stackIndex) + 1}`).join(' / ');
          return new Option(row.label || `${row.relativePath}${origins ? ` · ${origins}` : ''}`, row.relativePath);
        })];
        screen.replaceChildren(...options);
        if ([...screen.options].some(option => option.value === preferred)) screen.value = preferred;
        else screen.value = '';
        if (screenCatalog.length && rows.length > options.length - 1) {
          worldStatus.textContent = `${screenCatalog.length} arquivos JSON UI locais catalogados. Exibindo ${options.length - 1} de ${rows.length} resultados; use a busca para localizar qualquer arquivo.`;
        } else if (screenCatalog.length && !rows.length) {
          worldStatus.textContent = 'Nenhuma tela corresponde ao filtro.';
        }
      }
      async function locate(action) {
        const relative = screen.value;
        chooseWorld.disabled = openWorld.disabled = screen.disabled = screenSearch.disabled = true;
        worldStatus.textContent = 'Conferindo a pilha registrada e os manifests…';
        try {
          const result = await window.studio.worldUiSource({ action, relative });
          if (!dialog.open) return;
          if (result) {
            worldSelected = true;
            populateWorld(result);
            if (action === 'choose') {
              worldStatus.textContent = 'Mundo selecionado; indexando as telas JSON UI locais…';
              const catalog = Array.isArray(result.screens) ? result
                : await window.studio.worldUiSource({ action: 'list' });
              if (!dialog.open) return;
              populateScreenCatalog(catalog, relative);
              worldSelected = true;
              if (screen.value) {
                const resolution = await window.studio.worldUiSource({ action: 'resolve', relative: screen.value });
                if (!dialog.open) return;
                populateWorld(resolution);
              } else {
                matches = [];
                found.replaceChildren();
                openWorld.disabled = true;
                worldStatus.textContent = 'Mundo selecionado. Escolha uma tela JSON UI para resolver as fontes.';
              }
            }
          } else {
            worldStatus.textContent = 'Seleção cancelada.';
          }
        } catch (error) {
          matches = [];
          found.replaceChildren();
          worldStatus.textContent = error.message;
        } finally {
          chooseWorld.disabled = screen.disabled = screenSearch.disabled = false;
          openWorld.disabled = !screen.value || matches.length === 0;
        }
      }
      const chooseWorld = button('Selecionar pasta do mundo', () => locate('choose'));
      const openWorld = button('Abrir arquivo selecionado', async () => {
        if (!matches.some(candidate => candidate.path === found.value)) {
          worldStatus.textContent = 'Selecione um dos arquivos encontrados.';
          return;
        }
        const relative = screen.value, candidate = found.value, snapshot = current(), uiSnapshot = currentInterface();
        chooseWorld.disabled = openWorld.disabled = screen.disabled = true;
        try {
          await host.prepareOpen(async () => {
            const result = await window.studio.worldUiSource({ action: 'open', relative, candidate });
            await host.openFolder(result.source, { follow: false });
            host.addDocument(result.file);
            const imported = worldImportBindings(relative, snapshot, uiSnapshot,
              (...args) => host.assets.translate(...args));
            const values = imported.values;
            if (Object.keys(values).length) {
              host.simulator.applyValues(values, { scenario: true });
              host.interactions?.reset();
              host.render();
              host.simulator.renderList();
            }
          });
          dialog.close();
          const feedback = document.getElementById('status');
          if (feedback) feedback.textContent = snapshot?.kind === 'message'
            && relative.replace(/\\/g, '/').toLowerCase().endsWith('/server_form.json')
            ? 'MessageFormData aplicado como prévia aproximada em long_form; confira o resultado no Minecraft.'
            : `Arquivo JSON UI aberto · ${relative}`;
        } catch (error) {
          worldStatus.textContent = error.message;
        } finally {
          chooseWorld.disabled = openWorld.disabled = screen.disabled = false;
        }
      });
      openWorld.disabled = true;
      screen.onchange = () => {
        if (worldSelected && screen.value) void locate('resolve');
        else {
          matches = [];
          found.replaceChildren();
          openWorld.disabled = true;
        }
      };
      screenSearch.addEventListener('input', () => {
        renderScreenOptions('');
        matches = [];
        found.replaceChildren();
        openWorld.disabled = true;
      });
      lookup.append(element('summary', 'Localizar arquivo pelo mundo e pelo menu'),
        element('p', 'Escolha a pasta do mundo e a UI que quer inspecionar. O catálogo inclui arquivos JSON em qualquer subpasta de ui/ dos packs registrados e da biblioteca vanilla. Ele lista fontes candidatas; não confirma sozinho qual tela está visível.'),
        screenSearch, screen, chooseWorld, worldStatus, found, openWorld);
      const calibration = element('details');
      const gameWindows = element('select');
      gameWindows.setAttribute('aria-label', 'Janela do Minecraft');
      gameWindows.style.cssText = 'min-width:min(280px,100%);max-width:100%';
      const factor = element('input');
      factor.type = 'number';
      factor.step = 'any';
      factor.value = '1';
      factor.style.cssText = 'width:104px;max-width:100%';
      const scaleLabel = element('label', 'Fator GUI (pixels físicos por pixel lógico) ');
      scaleLabel.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:100%';
      scaleLabel.append(factor);
      const syncPreview = element('input');
      syncPreview.type = 'checkbox';
      syncPreview.checked = true;
      syncPreview.setAttribute('aria-label', 'Sincronizar o preview com o tamanho da janela');
      const syncLabel = element('label', 'Atualizar o preview quando a janela mudar de tamanho ');
      syncLabel.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:100%';
      syncLabel.append(syncPreview);
      const calibrationStatus = element('p');
      calibrationStatus.setAttribute('aria-live', 'polite');
      const customViewportPanel = element('details');
      const customViewportFrame = element('div');
      customViewportFrame.setAttribute('role', 'group');
      customViewportFrame.setAttribute('aria-label', 'Área redimensionável do preview');
      customViewportFrame.style.cssText = 'box-sizing:content-box;display:grid;place-items:center;max-width:100%;max-height:55vh;min-width:64px;min-height:64px;resize:both;overflow:auto;border:2px solid #7da857;background-color:#121a16;background-image:linear-gradient(90deg,#ffffff08 1px,transparent 1px),linear-gradient(#ffffff08 1px,transparent 1px);background-size:16px 16px;color:#e7eee6;cursor:nwse-resize;margin:8px 0';
      const customViewportCaption = element('span', 'Preview do Minecraft');
      customViewportCaption.style.cssText = 'padding:6px 10px;background:#101510cc;border:1px solid #59694f;font:12px sans-serif;pointer-events:none';
      customViewportFrame.append(customViewportCaption);
      const customViewportDimensions = element('output');
      customViewportDimensions.setAttribute('aria-label', 'Dimensões do preview personalizado');
      customViewportDimensions.setAttribute('role', 'status');
      const customViewportInstructions = element('p', 'Arraste as bordas do quadro; a prévia principal acompanha em pixels lógicos. O fator GUI converte os pixels da janela do jogo.');
      customViewportPanel.append(element('summary', 'Tamanho personalizado do preview'), customViewportInstructions,
        customViewportFrame, customViewportDimensions);
      const screenshotStatus = element('p', 'A captura mostra pixels da janela; não revela sozinha o arquivo JSON nem os bindings internos.');
      screenshotStatus.setAttribute('role', 'status');
      const gameScreenshot = element('img');
      gameScreenshot.alt = 'Captura da área útil da janela do Minecraft Bedrock';
      gameScreenshot.hidden = true;
      gameScreenshot.style.cssText = 'display:block;max-width:min(100%,640px);max-height:360px;object-fit:contain;background:#111;margin:8px auto;border:1px solid var(--line,#555)';
      const screenshotPanel = element('details');
      screenshotPanel.open = false;
      let windows = [];
      let resizeFrameScale = 1;
      let expectedFrameWidth = 0, expectedFrameHeight = 0;
      let customResizeTimer = 0, sizePollInFlight = false;
      function setCustomFrameSize(width, height) {
        const safeWidth = Math.min(4096, Math.max(64, Math.round(width)));
        const safeHeight = Math.min(4096, Math.max(64, Math.round(height)));
        resizeFrameScale = Math.min(1, 640 / safeWidth, 420 / safeHeight);
        expectedFrameWidth = safeWidth * resizeFrameScale;
        expectedFrameHeight = safeHeight * resizeFrameScale;
        customViewportFrame.dataset.cssScale = String(resizeFrameScale);
        customViewportFrame.style.width = `${expectedFrameWidth}px`;
        customViewportFrame.style.height = `${expectedFrameHeight}px`;
        customViewportDimensions.textContent = `${safeWidth} × ${safeHeight} px lógicos`;
      }
      function applyPreviewDimensions(width, height, source = 'window') {
        const widthInput = document.getElementById('width');
        const heightInput = document.getElementById('height');
        if (!widthInput || !heightInput) throw Error('Os campos de resolução do preview não estão disponíveis.');
        widthInput.value = String(width);
        heightInput.value = String(height);
        widthInput.dispatchEvent(new Event('change', { bubbles: true }));
        heightInput.dispatchEvent(new Event('change', { bubbles: true }));
        document.getElementById('fit')?.click();
        if (source !== 'drag') setCustomFrameSize(width, height);
        customViewportDimensions.textContent = `${width} × ${height} px lógicos`;
        calibrationStatus.textContent = `Preview sincronizado: ${width} × ${height} px lógicos.`;
      }
      const customViewportObserver = new ResizeObserver(entries => {
        const rect = entries.at(-1)?.contentRect;
        if (!rect || (Math.abs(rect.width - expectedFrameWidth) < 0.75
          && Math.abs(rect.height - expectedFrameHeight) < 0.75)) return;
        clearTimeout(customResizeTimer);
        customResizeTimer = window.setTimeout(() => {
          try {
            const [width, height] = customViewportSize(rect.width, rect.height,
              Number(customViewportFrame.dataset.cssScale));
            syncPreview.checked = false;
            applyPreviewDimensions(width, height, 'drag');
          } catch (error) {
            customViewportDimensions.textContent = error.message;
          }
        }, 90);
      });
      customViewportObserver.observe(customViewportFrame);
      function applySelectedWindowSize() {
        const chosen = selectedGameWindow();
        if (!chosen) return;
        if (!usableGameWindow(chosen)) { updateWindowActions(); return; }
        try {
          const [width, height] = logicalSize(chosen, factor.valueAsNumber);
          applyPreviewDimensions(width, height);
        } catch (error) {
          calibrationStatus.textContent = error.message;
        }
      }
      async function pollWindowSize() {
        if (sizePollInFlight || !dialog.open) return;
        const selected = selectedGameWindow();
        if (!selected) return;
        sizePollInFlight = true;
        try {
          const latest = await window.studio.minecraftWindowSizes();
          const row = latest.find(candidate => String(candidate.windowId) === String(selected.windowId));
          const changed = row && (row.width !== selected.width || row.height !== selected.height || !!row.minimized !== !!selected.minimized);
          const selectedId = String(selected.windowId);
          const windowOptionsChanged = latest.length !== windows.length || latest.some((item, index) =>
            String(item.windowId) !== String(windows[index].windowId) || windowCaption(item) !== windowCaption(windows[index]));
          windows = latest;
          if (windowOptionsChanged) {
            gameWindows.replaceChildren(...windows.map((item, index) => new Option(windowCaption(item), String(index))));
            const nextIndex = windows.findIndex(candidate => String(candidate.windowId) === selectedId);
            gameWindows.value = nextIndex >= 0 ? String(nextIndex) : '';
          }
          updateWindowActions();
          if (changed && usableGameWindow(row) && syncPreview.checked) {
            applySelectedWindowSize();
            if (screenshotPanel.open) {
              await captureGameScreen();
            }
          }
        } catch (error) {
          calibrationStatus.textContent = `Não foi possível acompanhar a janela: ${error.message}`;
        } finally {
          sizePollInFlight = false;
        }
      }
      syncPreview.addEventListener('change', () => {
        if (syncPreview.checked) applySelectedWindowSize();
        else calibrationStatus.textContent = 'Sincronização automática pausada; ajuste o viewport arrastando o quadro.';
      });
      factor.addEventListener('input', () => { if (syncPreview.checked) applySelectedWindowSize(); });
      gameWindows.addEventListener('change', () => { updateWindowActions(); if (syncPreview.checked) applySelectedWindowSize(); });
      customViewportPanel.addEventListener('toggle', () => {
        if (!customViewportPanel.open) return;
        const width = Number(document.getElementById('width')?.value) || 640;
        const height = Number(document.getElementById('height')?.value) || 360;
        setCustomFrameSize(width, height);
      });
      let captureInFlight = false;
      let windowWasUnavailable = false;
      function selectedGameWindow() {
        return gameWindows.value === '' ? null : windows[Number(gameWindows.value)];
      }
      function windowCaption(row) {
        return row.minimized ? `${row.title} · minimizada` : `${row.title} · ${row.width} × ${row.height}`;
      }
      function updateWindowActions() {
        const chosen = selectedGameWindow();
        const usable = usableGameWindow(chosen);
        applySize.disabled = !usable;
        captureScreenshot.disabled = captureInFlight || !usable;
        if (!usable) {
          windowWasUnavailable = true;
          gameScreenshot.hidden=true;
          if (chosen) {
            const message=chosen.minimized ? 'Minecraft está aberto, mas a janela está minimizada. Restaure-a para calibrar ou comparar imagens; a importação de dados continua independente da captura.' : 'A janela não forneceu uma área útil para calibrar ou comparar imagens.';
            calibrationStatus.textContent = screenshotStatus.textContent = message;
          } else screenshotStatus.textContent = 'Abra ou restaure uma janela do Minecraft Bedrock para capturar a tela.';
        } else if (windowWasUnavailable) {
          windowWasUnavailable = false;
          calibrationStatus.textContent = 'Área útil lida. Informe o fator GUI usado no jogo.';
          screenshotStatus.textContent = 'Janela disponível para captura e comparação.';
        }
      }
      async function captureGameScreen() {
        const chosen = selectedGameWindow();
        if (!usableGameWindow(chosen) || captureInFlight) { updateWindowActions(); return; }
        captureInFlight = true;
        captureScreenshot.disabled = true;
        screenshotStatus.textContent = 'Capturando a área útil da janela…';
        try {
          const result = await window.studio.captureMinecraftWindow({ windowId: chosen.windowId });
          gameScreenshot.src = result.dataUrl;
          gameScreenshot.hidden = false;
          screenshotStatus.textContent = `Captura visual · ${chosen.title} · ${chosen.width} × ${chosen.height}. Arquivo e bindings não confirmados pela imagem.`;
        } catch (error) {
          gameScreenshot.hidden = true;
          screenshotStatus.textContent = error.message;
        } finally {
          captureInFlight = false;
          updateWindowActions();
        }
      }
      const captureScreenshot = button('Capturar tela do Minecraft', captureGameScreen);
      captureScreenshot.disabled = true;
      screenshotPanel.append(element('summary', 'Tela atual do Minecraft'), captureScreenshot, screenshotStatus, gameScreenshot);
      screenshotPanel.addEventListener('toggle', () => {
        if (screenshotPanel.open && windows.length && !gameScreenshot.src && !captureScreenshot.disabled) void captureGameScreen();
      });
      const readWindow = button('Ler dimensões da janela', async () => {
        readWindow.disabled = applySize.disabled = captureScreenshot.disabled = true;
        try {
          windows = await window.studio.minecraftWindowSizes();
          gameWindows.replaceChildren(...windows.map((row, index) =>
            new Option(windowCaption(row), String(index))));
          calibrationStatus.textContent = windows.length ? 'Área útil lida. Informe o fator GUI usado no jogo.' : 'Nenhuma janela visível do Minecraft Bedrock está disponível.';
          if (windows.length) {
            gameWindows.value = String(Math.max(0,windows.findIndex(usableGameWindow)));
            updateWindowActions();
            if (syncPreview.checked) applySelectedWindowSize();
            if (screenshotPanel.open && !captureScreenshot.disabled) await captureGameScreen();
          } else {
            gameScreenshot.hidden = true;
            screenshotStatus.textContent = 'Abra ou restaure uma janela do Minecraft Bedrock para capturar a tela.';
          }
        } catch (error) {
          windows = [];
          gameWindows.replaceChildren();
          gameScreenshot.hidden = true;
          calibrationStatus.textContent = error.message;
        } finally {
          readWindow.disabled = false;
          updateWindowActions();
        }
      });
      const applySize = button('Aplicar ao preview', () => {
        applySelectedWindowSize();
      });
      applySize.disabled = true;
      const windowRow = element('div');
      windowRow.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;max-width:100%;margin:8px 0';
      windowRow.append(readWindow, gameWindows);
      const scaleRow = element('div');
      scaleRow.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;max-width:100%;margin:8px 0';
      scaleRow.append(scaleLabel, syncLabel, applySize);
      calibration.append(element('summary', 'Calibrar pela janela do Minecraft'), windowRow,
        scaleRow, customViewportPanel, calibrationStatus);
      const clearSourceChoice = () => {
        if (!sourceChoice) return;
        sourceChoice = null;
        status.textContent = 'Registro selecionado. Abra a fonte correspondente para importar.';
      };
      forms.onchange = () => {
        clearSourceChoice();
        update();
      };
      staticFormsSelect.onchange = updateStatic;
      candidates.onchange = () => {
        const snapshot = current();
        apply.disabled = !snapshot || (snapshot.interfaceSource == null && !selectedSources.has(candidates.value));
        updateStatic();
      };
      uiSnapshots.onchange = () => {
        clearSourceChoice();
        updateInterface();
      };
      dialog.append(element('h2', 'Importar menu aberto do Minecraft'),
        element('p', 'Importe dados de runtime do Content Log ou analise scripts do Behavior Pack. O Content Log é relido automaticamente a cada 1,5 s enquanto esta janela estiver aberta. Valores que dependem do jogador ou do mundo são identificados como dinâmicos, nunca inventados.'),
        screenshotPanel, lookup, calibration, refreshButton, status,
        element('h3', 'Formulários capturados'), forms, fields, list, candidates, apply,
        staticPanel,
        element('h3', 'HUD e outras UIs capturadas'), uiSnapshots, uiFields, openUiButton,
        raw, help,
        button('Fechar', () => dialog.close()));
      dialog.addEventListener('close', () => {
        clearInterval(refreshTimer);
        customViewportObserver.disconnect();
        clearTimeout(customResizeTimer);
        dialog.remove();
      }, { once: true });
      document.body.append(dialog);
      dialog.showModal();
      void refresh(true);
      void discoverLocalScreens();
      void readWindow.click();
      refreshTimer = window.setInterval(() => {
        if (dialog.open) { void refresh(true); void pollWindowSize(); }
        else clearInterval(refreshTimer);
      }, 1500);
    };
    const command = button('Importar menu aberto do Minecraft', () => {
      if (menu) menu.open = false;
      open();
    });
    command.id = 'studio-form-capture';
    if (menu) command.setAttribute('role', 'menuitem');
    container.append(command);
  };
})();
