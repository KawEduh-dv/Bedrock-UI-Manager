import { identifier } from './expression.js';
const channels = Object.freeze({
  title: '#hud_title_text_string',
  subtitle: '#hud_subtitle_text_string',
  actionbar: '#hud_actionbar_text_string',
});
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
const button = (text, run) => {
  const n = el('button', text);
  n.type = 'button';
  n.onclick = run;
  return n;
};
export function externalConsumers(scene, binding) {
  return scene.items.flatMap(node =>
    (Array.isArray(node.raw.bindings) ? node.raw.bindings : [])
      .filter(
        row => JSON.stringify(row).includes(binding) || identifier(row.binding_name, node.vars) === binding,
      )
      .map(row => ({ node, binding: row })),
  );
}
export class ExternalDataPanel {
  constructor(host) {
    this.host = host;
    this.rows = [];
    this.files = [];
    this.generation = 0;
  }
  open(importedSource) {
    const dialog = el('dialog');
    dialog.className = 'studio-tool external-data';
    dialog.setAttribute('aria-label', 'Dados externos / BP');
    const owner = this.host.document();
    const status = el('p'),
      search = el('input'),
      list = el('select'),
      detail = el('pre'),
      bindings = el('pre'),
      message = el('textarea'),
      sourceCode = el('pre'),
      bindingPicker = el('select');
    let frame = 0;
    bindingPicker.setAttribute('aria-label', 'Binding de destino (automático ou manual)');
    bindingPicker.append(new Option('Selecione um binding da composição', ''));
    const known = new Set();
    for (const node of this.host.scene().items)
      for (const row of Array.isArray(node.raw.bindings) ? node.raw.bindings : []) {
        const name = identifier(row.binding_name, node.vars),
          type = identifier(row.binding_type, node.vars);
        if (
          !['view', 'collection', 'collection_details'].includes(type) &&
          typeof name === 'string' &&
          /^#[\w.]+$/.test(name)
        )
          known.add(name);
      }
    for (const name of known) bindingPicker.append(new Option(name, name));
    status.setAttribute('role', 'status');
    search.setAttribute('aria-label', 'Filtrar canais e mensagens');
    list.setAttribute('aria-label', 'Mensagens detectadas no BP');
    list.size = 8;
    message.setAttribute('aria-label', 'Mensagem de teste');
    message.rows = 3;
    let selected;
    const close = () => {
      this.generation++;
      cancelAnimationFrame(frame);
      this.worker?.terminate();
      this.worker = null;
      dialog.close();
      dialog.remove();
    };
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });
    const simulate = button('Simular mensagem', () => {
      if (this.host.document() !== owner) {
        status.textContent = 'A composição mudou. Reabra a ferramenta.';
        return;
      }
      const binding = bindingPicker.value,
        consumers = binding && externalConsumers(this.host.scene(), binding);
      if (!consumers?.length) {
        status.textContent =
          'Nenhum binding correspondente foi encontrado nesta composição; abra a UI consumidora.';
        return;
      }
      this.host.apply({ [binding]: message.value });
      status.textContent = 'Mensagem simulada em ' + binding + '; JSON UI preservado.';
    });
    message.oninput = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (dialog.isConnected && !simulate.disabled) simulate.onclick();
      });
    };
    const showBinding = () => {
      const binding = bindingPicker.value,
        consumers = binding ? externalConsumers(this.host.scene(), binding) : [];
      bindings.textContent = consumers
        .map(row => row.node.runtimeName + '\n' + JSON.stringify(row.binding, null, 2))
        .join('\n\n');
      simulate.disabled = !consumers.length;
      return { binding, consumers };
    };
    bindingPicker.onchange = () => {
      cancelAnimationFrame(frame);
      const { binding, consumers } = showBinding();
      status.textContent = binding
        ? 'Mapeamento manual para ' +
          binding +
          ' · ' +
          consumers.length +
          ' controles/bindings encontrados. O significado do payload é definido pelo usuário.'
        : 'Escolha um binding real; nenhum valor foi inventado.';
    };
    const select = () => {
      cancelAnimationFrame(frame);
      selected = list.value === '' ? undefined : this.rows[Number(list.value)];
      const detected = channels[selected?.channel];
      bindingPicker.value = known.has(detected) ? detected : '';
      const { binding, consumers } = showBinding();
      detail.textContent = selected
        ? JSON.stringify(
            {
              canal: selected.channel,
              origem: selected.file,
              linha: selected.line,
              coluna: selected.column,
              via: selected.via,
              padrao: selected.parts,
              interpretacao: selected.exact
                ? 'Literal identificado; significado depende dos bindings.'
                : 'Formato detectado, significado ainda não determinado.',
              binding,
              controles: consumers.length,
            },
            null,
            2,
          )
        : 'Nenhuma mensagem selecionada.';
      message.value = selected?.exact ? selected.message : '';
      const text = this.files.find(file => file.name === selected?.file)?.text || '',
        offset = selected?.via?.at(-1)?.offset ?? selected?.offset ?? 0;
      sourceCode.textContent = text.slice(Math.max(0, offset - 180), offset + 500);
    };
    const refresh = () => {
      const filtered = this.rows
        .map((row, index) => ({ row, index }))
        .filter(({ row }) =>
          (row.channel + ' ' + row.file + ' ' + JSON.stringify(row.parts))
            .toLowerCase()
            .includes(search.value.toLowerCase()),
        );
      list.replaceChildren(
        ...filtered
          .slice(0, 200)
          .map(
            ({ row, index }) =>
              new Option(
                row.channel +
                  ' · ' +
                  row.file +
                  ':' +
                  row.line +
                  ' · ' +
                  (row.exact
                    ? row.message
                    : row.parts?.map(p => p.text ?? '{' + p.expression + '}').join('')),
                String(index),
              ),
          ),
      );
      if (list.options.length && list.selectedIndex < 0) list.selectedIndex = 0;
      status.textContent =
        filtered.length +
        ' mensagens candidatas; exibindo ' +
        Math.min(200, filtered.length) +
        '. Refine o filtro. Chamadas estáticas não comprovam o tipo do receptor JS.';
      select();
    };
    const load = button('Analisar Behavior Pack…', async () => {
      const generation = ++this.generation;
      try {
        this.worker?.terminate();
        status.textContent = 'Escolhendo BP…';
        const source = importedSource || (await window.studio.behaviorSource?.());
        importedSource = null;
        if (generation !== this.generation || !dialog.isConnected) return;
        if (!source) {
          status.textContent = 'Nenhum BP selecionado. A análise de BP requer o aplicativo desktop.';
          return;
        }
        this.files = source.files;
        status.textContent = 'Analisando estaticamente em worker…';
        this.worker = new Worker(new URL('./protocol-worker.js', import.meta.url), { type: 'module' });
        this.worker.onmessage = event => {
          if (generation !== this.generation) return;
          const result = event.data;
          if (result.complete) {
            this.rows = result.rows;
            this.worker.terminate();
            this.worker = null;
            refresh();
            if (result.errors.length)
              status.textContent +=
                ' ' +
                result.errors.length +
                ' arquivos não puderam ser analisados: ' +
                result.errors.map(e => e.file + ': ' + e.message).join('; ');
          } else status.textContent = 'Analisando ' + result.progress + ' / ' + result.total + ' arquivos…';
        };
        this.worker.onerror = event => {
          if (generation !== this.generation) return;
          status.textContent = 'Análise interrompida: ' + event.message;
          this.worker?.terminate();
          this.worker = null;
        };
        this.worker.postMessage({ files: source.files });
      } catch (error) {
        if (generation === this.generation) status.textContent = error.message;
      }
    });
    list.onchange = select;
    search.oninput = refresh;
    const details = (title, content) => {
      const n = el('details');
      n.append(el('summary', title), content);
      return n;
    };
    dialog.append(
      el('h2', 'Cenários → Dados externos / BP'),
      el(
        'p',
        'Análise estática e simulação. Scripts do add-on não são executados. Abra a UI do RP consumidora antes de simular.',
      ),
      load,
      status,
      search,
      list,
      detail,
      el('label', 'Binding de destino (automático ou manual)'),
      bindingPicker,
      el('label', 'Mensagem de teste'),
      message,
      simulate,
      details('Ver bindings', bindings),
      details('Ver código de origem', sourceCode),
      button('Fechar', close),
    );
    for (const pack of this.host.imported?.() || [])
      dialog.append(
        button('Analisar BP importado · ' + pack.label, async () => {
          try {
            importedSource = await window.studio.behaviorSource({ root: pack.root });
            load.click();
          } catch (error) {
            status.textContent = error.message;
          }
        }),
      );
    document.body.append(dialog);
    dialog.showModal();
    refresh();
    if (importedSource) load.click();
    return dialog;
  }
}
