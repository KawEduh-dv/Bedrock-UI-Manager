// Controls for any resolved UI element, independent from engine binding profiles.
export class ElementTools {
  constructor(host) {
    this.host = host;
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'element-browser';
    const title = document.createElement('h2');
    title.textContent = 'Todos os elementos da raiz';
    this.search = document.createElement('input');
    this.search.placeholder = 'Buscar nome, tipo ou caminho…';
    this.search.setAttribute('aria-label', 'Buscar elementos');
    const note = document.createElement('p');
    note.textContent =
      'Inclui controles ocultos e estados inativos. Simulações não alteram o JSON. Ativar também revela os ancestrais.';
    this.list = document.createElement('div');
    this.list.className = 'element-list';
    this.dialog.append(
      title,
      note,
      this.search,
      this.list,
      this.button('Fechar', () => this.dialog.close()),
    );
    document.body.append(this.dialog);
    this.search.oninput = () => {
      this.limit = 120;
      this.refresh();
    };
  }
  button(text, run) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = run;
    return b;
  }
  open() {
    this.refresh();
    this.dialog.showModal();
  }
  refresh() {
    const query = this.search.value.toLowerCase();
    this.list.replaceChildren();
    const scene = this.host.catalog();
    const count = document.createElement('p');
    count.textContent = scene.items.length + ' elementos resolvidos (incluindo ocultos)';
    this.list.append(count);
    let shown = 0,
      matched = 0;
    for (const n of scene.items) {
      if (![n.name, n.value.type, n.key].join(' ').toLowerCase().includes(query)) continue;
      matched++;
      if (shown++ >= (this.limit || 120)) continue;
      const row = document.createElement('div');
      row.className = 'element-row';
      const name = this.button(n.name, () => {
        this.host.select(n);
        this.dialog.close();
      });
      name.title = n.key;
      const status = document.createElement('small');
      status.textContent =
        (n.value.type || 'sem tipo') + ' · ' + (n.hidden || n.stateHidden ? 'oculto' : 'visível');
      row.append(
        name,
        status,
        this.button('Ativar', () => {
          this.host.reveal(n);
          this.refresh();
        }),
        this.button('Desativar', () => {
          this.host.set(n, 'visible', false);
          this.refresh();
        }),
      );
      this.list.append(row);
    }
    if (matched > (this.limit || 120))
      this.list.append(
        this.button('Mostrar mais 120 controles', () => {
          this.limit = (this.limit || 120) + 120;
          this.refresh();
        }),
      );
  }
  inspector(target, n) {
    const group = document.createElement('details');
    group.className = 'ins-group element-simulation';
    group.dataset.inspectorGroup = 'element-simulation';
    const title = document.createElement('summary');
    title.textContent = 'SIMULAR ESTE ELEMENTO · SEM ALTERAR JSON';
    const note = document.createElement('p');
    note.className = 'hint';
    note.textContent =
      'Vale para imagens, textos, painéis, botões, renderers e demais controles. As propriedades reais continuam disponíveis na edição do controle.';
    group.append(
      title,
      note,
      this.button('Ativar com ancestrais', () => this.host.reveal(n)),
      this.button('Desativar na simulação', () => this.host.set(n, 'visible', false)),
      this.button('Ocultar apenas no editor', () => this.host.set(n, '_editorHidden', true)),
      this.button('Mostrar no editor', () => this.host.set(n, '_editorHidden', false)),
      this.button('Restaurar este elemento', () => this.host.reset(n)),
    );
    for (const [prop, min, max, step] of [
      ['alpha', 0, 1, 0.01],
      ['clip_ratio', 0, 1, 0.01],
    ]) {
      const label = document.createElement('label');
      label.className = 'field';
      const caption = document.createElement('span');
      caption.textContent =
        prop === 'clip_ratio' ? 'Recorte / progresso (0 = completo; 1 = vazio)' : 'Opacidade';
      const output = document.createElement('output');
      const input = document.createElement('input');
      input.type = 'range';
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = n.value[prop] ?? (prop === 'alpha' ? 1 : 0);
      output.value = input.value;
      input.setAttribute('aria-label', 'Simular ' + prop);
      input.oninput = () => {
        output.value = input.value;
        this.host.set(n, prop, Number(input.value));
      };
      label.append(caption, input, output);
      group.append(label);
    }
    const prop = document.createElement('input');
    prop.placeholder = 'Propriedade: text, size, offset, color, enabled…';
    prop.setAttribute('aria-label', 'Propriedade simulada');
    const value = document.createElement('textarea');
    value.placeholder = 'Valor JSON: "Texto", true, [40, 20], 0.5…';
    value.setAttribute('aria-label', 'Valor simulado');
    const feedback = document.createElement('p');
    feedback.className = 'hint';
    const advanced = document.createElement('div');
    advanced.append(
      prop,
      value,
      this.button('Simular propriedade', () => {
        try {
          if (
            !prop.value.trim() ||
            ['controls', 'type', '__proto__', 'constructor', 'prototype'].includes(prop.value.trim())
          )
            throw Error('Use uma propriedade de aparência ou layout; estrutura e tipo são editados no JSON.');
          this.host.set(n, prop.value.trim(), JSON.parse(value.value));
          feedback.textContent = 'Simulação aplicada.';
        } catch (e) {
          feedback.textContent = e.message;
        }
      }),
      feedback,
    );
    group.append(
      this.button('Simular outra propriedade…', () => {
        const dialog = document.createElement('dialog');
        dialog.className = 'studio-tool';
        dialog.ariaLabel = 'Simulação avançada de propriedade';
        dialog.append(
          advanced,
          this.button('Fechar', () => {
            dialog.close();
            advanced.remove();
            dialog.remove();
          }),
        );
        document.body.append(dialog);
        dialog.showModal();
      }),
    );
    target.append(group);
  }
}
