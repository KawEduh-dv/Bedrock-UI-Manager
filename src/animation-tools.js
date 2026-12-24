import { sampleAnimation, animationTypes } from './animations.js';
import { animationDefinitionEntries } from './animation-definitions.js';
export class AnimationTools {
  constructor(host) {
    this.host = host;
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'animation-dialog';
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
    this.dialog.replaceChildren();
    const title = document.createElement('h2');
    title.textContent = 'Animações JSON UI';
    this.select = document.createElement('select');
    this.select.setAttribute('aria-label', 'Selecionar animação');
    // Inclui definições que herdam anim_type de outra (nome@base).
    this.definitions = animationDefinitionEntries(this.host.registry);
    for (const [ref] of this.definitions) this.select.append(new Option(ref, ref));
    this.form = document.createElement('section');
    this.message = document.createElement('p');
    this.dialog.append(
      title,
      this.select,
      this.form,
      this.message,
      this.button('Fechar', () => this.dialog.close()),
    );
    this.select.onchange = () => this.render();
    this.render();
    this.dialog.showModal();
  }
  render() {
    this.form.replaceChildren();
    this.message.textContent = '';
    const pair = this.definitions.find(([ref]) => ref === this.select.value);
    if (!pair) {
      this.message.textContent = 'Nenhuma definição de animação carregada.';
      return;
    }
    const [ref, definition] = pair,
      source = this.host.source(definition),
      resolved = this.host.registry.resolve(definition.name, definition.value, definition.data).value;
    const info = document.createElement('p');
    info.textContent = animationTypes.has(resolved.anim_type)
      ? 'Faixa ' +
        resolved.anim_type +
        ' · endpoints from/to, easing e cadeias next. A prévia principal muda nos controles que usam esta animação.'
      : 'Tipo preservado, mas sem interpretação visual: ' + resolved.anim_type;
    this.form.append(info);
    const duration =
      resolved.anim_type === 'flip_book'
        ? (Number(resolved.frame_count) || 1) / (Number(resolved.fps) || 10)
        : typeof resolved.duration === 'number' && Number.isFinite(resolved.duration)
          ? Math.max(0, resolved.duration)
          : 0.3;
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = 0;
    slider.max = Math.max(0.01, duration * (resolved.reversible ? 2 : 1));
    slider.step = 0.001;
    slider.value = 0;
    slider.setAttribute('aria-label', 'Tempo da animação selecionada');
    const output = document.createElement('pre');
    const markers = document.createElement('p');
    markers.textContent =
      '◆ from · 0 s                         ◆ to · ' +
      duration +
      ' s' +
      (resolved.reversible ? ' · retorno até ' + duration * 2 + ' s' : '');
    const sample = () => {
      this.host.scrub(Number(slider.value), resolved.play_event);
      const node = this.host.scene().items.find(n => JSON.stringify(n.raw).includes('@' + ref));
      const result = sampleAnimation(
        '@' + ref,
        Number(slider.value),
        this.host.registry,
        definition.data,
        node?.vars || {},
        new Set(),
        { texture: node?.value?.texture, uvSize: node?.value?.uv_size },
      );
      output.textContent = JSON.stringify(
        { time: Number(slider.value), property: result?.type, value: result?.value },
        null,
        2,
      );
    };
    slider.oninput = sample;
    this.form.append(markers, slider, output);
    sample();
    if (!source) {
      this.message.textContent = 'Fonte original indisponível para edição.';
      return;
    }
    const fields = [];
    for (const key of [
      'from',
      'to',
      'duration',
      'easing',
      'next',
      'play_event',
      'end_event',
      'reset_event',
      'reversible',
      'destroy_at_end',
      'fps',
      'frame_count',
      'frame_step',
      'initial_uv',
    ]) {
      const label = document.createElement('label');
      label.className = 'field';
      const text = document.createElement('span');
      text.textContent = key + ' · valor JSON';
      const input = document.createElement('input');
      input.value = resolved[key] === undefined ? '' : JSON.stringify(resolved[key]);
      input.setAttribute('aria-label', 'Animação ' + key);
      label.append(text, input);
      fields.push({ key, input });
      this.form.append(label);
    }
    this.form.append(
      this.button('Aplicar alterações na definição', () => {
        const patches = fields
          .filter(
            ({ key, input }) =>
              input.value !== (resolved[key] === undefined ? '' : JSON.stringify(resolved[key])),
          )
          .map(({ key, input }) => ({
            path: [...source.path, key],
            value: input.value === '' ? undefined : JSON.parse(input.value),
          }));
        if (!patches.length) return;
        source.document.editMany(patches);
        this.host.changed();
        this.dialog.close();
      }),
      this.button('Ir para definição no código', () => {
        this.dialog.close();
        this.host.open(definition);
      }),
    );
  }
}
