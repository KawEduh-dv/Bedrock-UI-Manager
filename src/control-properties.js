import { get } from './model.js';
import { keyframePropertyTypes } from './animation-property-edit.js';
import { commandIcon } from './workspace-chrome.js';
import { generatedControl } from './referenced-editing.js';
import { controlProperties, propertyAllowedForType, propertyMetadata } from './ui-schema.js';
import { parseFieldJSON } from './pending-field-edit.js';
import { axisRules, inputMessages, parseAxis, parseDecimal, parseVector } from './property-input.js';
import { propertyConstraint } from './layout-constraints.js';
import { modifiedStep } from './numeric-scrub.js';
import { suggestedPropertyValue, suggestionOrigins } from './property-suggestion.js';
export { controlProperties } from './ui-schema.js';
export function allowedControlProperty(property, node) {
  return (
    !!controlProperties[property] &&
    propertyAllowedForType(property, node.value.type) &&
    (property !== 'grid_position' || (node.parent?.value?.type === 'grid' && !generatedControl(node)))
  );
}
// `previous` é o valor atual do vetor: eixo que não mudou não é conferido de novo.
export function parseControlProperty(property, text, previous) {
  const spec = controlProperties[property];
  if (!spec) throw Error('Use a edição avançada para esta propriedade.');
  if (/^[#$(@]/.test(text)) return text;
  if (spec.kind === 'string' || spec.kind === 'enum') return text;
  if (spec.kind === 'boolean') {
    if (spec.alsoAccepts?.includes(text)) return text;
    if (!['true', 'false'].includes(text))
      throw Error('Informe ' + ['true', 'false', ...(spec.alsoAccepts || [])].join(', ') + '.');
    return text === 'true';
  }
  if (spec.kind === 'number') {
    const value = parseDecimal(text);
    if (value === undefined) throw Error(inputMessages.number);
    if ((spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max))
      throw Error('Valor numérico fora da faixa válida para ' + property + '.');
    return value;
  }
  const value = parseFieldJSON(text);
  if (
    spec.kind === 'vector' &&
    (!Array.isArray(value) ||
      value.length !== 2 ||
      !value.every(v => typeof v === 'string' || Number.isFinite(v)))
  )
    throw Error(property + ' exige dois eixos ou uma expressão.');
  if (spec.kind === 'vector') return parseVector(property, value, previous);
  if (['controls', 'animations'].includes(spec.kind) && !Array.isArray(value))
    throw Error(property + ' exige uma lista.');
  if (property === 'anims' && !value.every(v => typeof v === 'string' && v.startsWith('@')))
    throw Error('Use referências @namespace.animação.');
  return value;
}
// Texto em Adicionar propriedade: aceita "right" com aspas, como JSON, ou right sem aspas.
const textValue = text => {
  try {
    return JSON.parse(text);
  } catch {
    return text.trim();
  }
};
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
export class ControlPropertiesPanel {
  constructor(host) {
    this.host = host;
  }
  button(text, run) {
    const button = el('button', text);
    button.onclick = () => {
      try {
        const result = run();
        result?.catch?.(error => this.host.error(error.message));
      } catch (error) {
        this.host.error(error.message);
      }
    };
    return button;
  }
  mount(target, node) {
    const section = el('section');
    section.className = 'control-properties';
    section.dataset.control = node.key;
    const source = this.host.source(node),
      raw =
        this.host.raw?.(node) ??
        (['definition', 'template'].includes(this.host.mode())
          ? get(source?.document.data, source?.path) || {}
          : get(this.host.document().data, node.path) || {});
    section.append(
      el('h3', 'PROPRIEDADES DO JSON'),
      el(
        'p',
        this.host.scopeLabel?.(node) ||
          (['definition', 'template'].includes(this.host.mode())
            ? 'Gravação na definição compartilhada · ' + source?.document.name
            : 'Gravação na instância deste contexto'),
      ),
      this.button('+ Adicionar propriedade', () => this.add(node)),
    );
    const groups = new Map();
    for (const [property, spec] of Object.entries(controlProperties)) {
      if (
        !allowedControlProperty(property, node) ||
        (property !== 'controls' &&
          property !== 'anims' &&
          node.raw[property] === undefined &&
          !Object.hasOwn(raw, property))
      )
        continue;
      if (!groups.has(spec.group)) {
        const group = el('details'),
          summary = el('summary', spec.group);
        group.open = ['Transformação', 'Aparência', 'Texto'].includes(spec.group);
        group.dataset.inspectorGroup = spec.group;
        group.append(summary);
        groups.set(spec.group, group);
        section.append(group);
      }
      const group = groups.get(spec.group);
      if (spec.kind === 'controls') {
        this.children(group, node);
        continue;
      }
      if (spec.kind === 'animations') {
        const list = el('div');
        list.append(
          el('small', (Array.isArray(node.raw.anims) ? node.raw.anims.length : 0) + ' animações vinculadas'),
          this.button('Editar animações deste controle', () => this.host.animations(node)),
        );
        // Propriedade animável sem linha no painel também pode ganhar faixa direto daqui (INS-021).
        if (this.host.animateProperty)
          for (const name of Object.keys(keyframePropertyTypes))
            if (
              allowedControlProperty(name, node) &&
              node.raw[name] === undefined &&
              !Object.hasOwn(raw, name)
            ) {
              const animate = this.button('Animar ' + name, () => this.host.animateProperty(node, name));
              animate.title = 'Cria uma faixa de animação sem gravar um valor fixo antes.';
              list.append(animate);
            }
        group.append(list);
        continue;
      }
      group.append(
        this.field(
          node,
          property,
          Object.hasOwn(raw, property) ? raw[property] : node.raw[property],
          Object.hasOwn(raw, property),
        ),
      );
    }
    const extras = Object.keys(raw).filter(
        key => !controlProperties[key] && key !== 'type' && !key.startsWith('$'),
      ),
      advanced = el('details');
    advanced.dataset.inspectorGroup = 'additional';
    advanced.append(
      el('summary', 'Propriedades adicionais'),
      el('p', 'Valores explícitos sem editor especializado são preservados. Edições usam JSON.'),
    );
    for (const key of extras) advanced.append(this.advancedField(node, key, raw[key]));
    if (extras.length) section.append(advanced);
    // Propriedade conhecida que não vale para este tipo: fica à vista, com aviso e remoção (INS-018).
    const incompatible = Object.keys(raw).filter(
      key => controlProperties[key] && !allowedControlProperty(key, node),
    );
    if (incompatible.length) {
      const group = el('details');
      group.open = true;
      group.dataset.inspectorGroup = 'incompatible';
      const note = el(
        'p',
        'O arquivo guarda estas propriedades, mas elas não valem para este tipo de controle.',
      );
      note.className = 'hint';
      group.append(el('summary', 'Sem efeito neste tipo · ' + (node.value.type || '?')), note);
      for (const key of incompatible) {
        const row = el('div'),
          remove = this.button('Remover', () => this.host.write(node, { [key]: undefined }));
        row.className = 'property-incompatible';
        row.dataset.property = key;
        remove.title = remove.ariaLabel = 'Remover ' + key;
        remove.disabled = this.host.canWrite?.(node, key) === false;
        row.append(el('strong', key), el('code', JSON.stringify(raw[key])), remove);
        group.append(row);
      }
      section.append(group);
    }
    target.append(section);
  }
  field(node, property, value, explicit) {
    const spec = controlProperties[property],
      wrap = el('div');
    wrap.className = 'property-editor';
    wrap.dataset.property = property;
    const heading = el('div'),
      label = el('strong', property),
      origin = this.host.origin(node, property),
      note = el(
        'small',
        (explicit ? 'Explícito' : 'Herdado') + ' · ' + (origin?.file || origin?.namespace || ''),
      );
    heading.className = 'property-editor-heading';
    label.title = spec.description;
    note.title = note.textContent;
    const action = (name, icon, run) => {
      const button = this.button(name, run);
      button.title = button.ariaLabel = name;
      button.className = 'property-heading-action';
      button.replaceChildren(commandIcon(icon));
      return button;
    };
    heading.append(
      label,
      note,
      action('Ver origem de ' + property, 'file', () => this.host.openOrigin(node, property)),
    );
    // A ajuda abre a entrada local da Biblioteca, que funciona sem internet e traz o link da fonte online.
    const help = this.helpAction(property);
    if (help) heading.append(help);
    if (this.host.animateProperty && Object.hasOwn(keyframePropertyTypes, property))
      heading.append(
        action('Animar ' + property, 'keyframe', () => this.host.animateProperty(node, property)),
      );
    wrap.append(heading);
    // Animação ligada por anims muda o valor na prévia: o campo mostra só o valor base (INS-021).
    const animated = this.host.animatedBy?.(node, property) || [];
    if (animated.length) {
      const hint = el('small', 'Animado por anims · ' + animated.join(', '));
      hint.className = 'hint property-animated';
      hint.title = 'O campo mostra o valor base. A prévia mostra o valor da animação no tempo atual.';
      wrap.dataset.animated = 'true';
      wrap.append(hint);
    }
    // Propriedade que o layout do pai ignora diz isso na própria linha (INS-013).
    const constraint = propertyConstraint(node, property);
    if (constraint) {
      const hint = el('small', constraint);
      hint.className = 'hint property-constraint';
      wrap.append(hint);
    }
    const commit = next => {
        this.host.write(node, { [property]: next });
      },
      dynamic = typeof value === 'string' && /^[#$(@]/.test(value),
      // A prévia só mostra o que pode ir para o JSON: valor recusado devolve a prévia ao documento.
      discard = () => this.host.preview?.(node, property, undefined),
      // Texto igual ao valor do documento (Esc, ou o valor redigitado) não deixa prévia guardada:
      // uma prévia presa esconderia depois o resultado de um Ctrl+Z (INS-027).
      show = read => {
        try {
          const next = read();
          if (JSON.stringify(next) === JSON.stringify(value)) discard();
          else this.host.preview(node, property, next);
        } catch {
          discard();
        }
      },
      apply = read => this.run(() => commit(read()), discard);
    if (spec.kind === 'vector' && Array.isArray(value)) {
      const row = el('div');
      row.className = 'property-vector';
      for (const [axis, part] of value.entries()) {
        const input = el('input');
        input.value = part;
        input.setAttribute('aria-label', property + ' ' + (axis ? 'Y' : 'X'));
        input.dataset.editorKey = property + axis;
        // Eixo numérico ou medida aceita arraste horizontal (src/numeric-scrub.js).
        if (['dimension', 'number'].includes(axisRules[property]?.kind)) {
          input.dataset.scrub = '';
          if (axisRules[property].min !== undefined) input.dataset.min = String(axisRules[property].min);
        }
        // Só o eixo digitado é conferido: o outro fica como veio do arquivo.
        const read = () => {
          const next = [...value];
          next[axis] = parseAxis(property, input.value);
          return next;
        };
        input.oninput = () => show(read);
        input.onchange = () => apply(read);
        row.append(input);
      }
      wrap.append(row);
    } else if (property === 'color' && Array.isArray(value)) {
      const row = el('div');
      row.className = 'property-vector';
      const inputs = value.map((component, index) => {
        const input = el('input');
        input.type = 'number';
        input.min = '0';
        input.max = '1';
        input.step = '.01';
        input.value = component;
        input.ariaLabel = 'color ' + ['R', 'G', 'B', 'A'][index];
        input.dataset.editorKey = 'color' + index;
        return input;
      });
      const read = () => {
        const components = inputs.map(input => Number(input.value));
        if (
          inputs.some(input => input.value.trim() === '') ||
          components.some(part => !Number.isFinite(part) || part < 0 || part > 1)
        )
          throw Error('Use valores RGB/RGBA entre 0 e 1.');
        return components;
      };
      // Seletor de cor ao lado dos canais: escolhe R, G e B e mantém o alfa escrito (INS-023).
      const picker = el('input');
      picker.type = 'color';
      picker.ariaLabel = 'Escolher cor';
      picker.title = 'Escolher cor';
      picker.dataset.editorKey = 'color-picker';
      const toHex = () =>
        '#' +
        inputs
          .slice(0, 3)
          .map(input => {
            const part = Math.round(Math.min(1, Math.max(0, Number(input.value) || 0)) * 255);
            return part.toString(16).padStart(2, '0');
          })
          .join('');
      picker.value = toHex();
      const fromPicker = () => {
        for (let index = 0; index < 3 && index < inputs.length; index++)
          inputs[index].value = String(
            Number((parseInt(picker.value.slice(1 + index * 2, 3 + index * 2), 16) / 255).toFixed(3)),
          );
      };
      picker.oninput = () => {
        fromPicker();
        show(read);
      };
      picker.onchange = () => {
        fromPicker();
        apply(read);
      };
      for (const input of inputs) {
        input.oninput = () => {
          picker.value = toHex();
          show(read);
        };
        input.onchange = () => apply(read);
        row.append(input);
      }
      if (inputs.length >= 3) row.append(picker);
      wrap.append(row);
    } else if (spec.kind === 'json') {
      wrap.append(this.advancedField(node, property, value));
    } else {
      const input = el(
        spec.kind === 'boolean' || spec.choices ? 'select' : spec.kind === 'json' ? 'textarea' : 'input',
      );
      input.dataset.editorKey = property;
      input.setAttribute('aria-label', 'Propriedade ' + property);
      if (input.tagName === 'SELECT') {
        input.append(new Option('herdado / padrão', ''));
        for (const choice of spec.choices || ['true', 'false']) input.append(new Option(choice, choice));
        if (
          dynamic ||
          (value !== undefined &&
            ![...(spec.choices || ['true', 'false'])].map(String).includes(String(value)))
        )
          input.append(new Option(String(value), String(value)));
        input.value = String(value ?? '');
      } else {
        if (spec.kind === 'number' && !dynamic) {
          input.type = 'number';
          input.step = spec.step || 1;
          if (spec.min !== undefined) input.min = spec.min;
          if (spec.max !== undefined) input.max = spec.max;
        }
        input.value = typeof value === 'string' ? value : JSON.stringify(value ?? '');
        if (input.type === 'number') {
          // A roda grava 240 ms depois do último giro. Sair do campo antes disso (trocar a seleção
          // recria o painel) grava na hora: a prévia nunca fica com um valor fora do JSON.
          let wheelTimer, wheelValue;
          const flushWheel = () => {
            clearTimeout(wheelTimer);
            if (wheelValue === undefined) return;
            const next = wheelValue;
            wheelValue = undefined;
            apply(() => next);
          };
          input.addEventListener('blur', flushWheel);
          input.addEventListener(
            'wheel',
            event => {
              if (document.activeElement !== input) return;
              event.preventDefault();
              // Mesma tabela do arraste: Shift rápido, Alt fino, sem fração em campo de passo inteiro.
              const step = modifiedStep(spec.step || 1, event, Number.isInteger(spec.step || 1)),
                next = Math.max(
                  spec.min ?? -Infinity,
                  Math.min(spec.max ?? Infinity, Number(input.value) - Math.sign(event.deltaY) * step),
                );
              input.value = String(Number(next.toFixed(6)));
              this.host.preview(node, property, next);
              wheelValue = next;
              clearTimeout(wheelTimer);
              wheelTimer = setTimeout(flushWheel, 240);
            },
            { passive: false },
          );
        }
      }
      // Campo numérico com texto que o navegador não entende chega vazio: não é pedido de remoção.
      const read = () => {
        if (input.validity?.badInput) throw Error(inputMessages.number);
        return input.value === '' ? undefined : parseControlProperty(property, input.value);
      };
      if (!['json'].includes(spec.kind)) input.oninput = () => show(read);
      if (input.tagName === 'TEXTAREA')
        input.onkeydown = event => {
          if (event.ctrlKey && event.key === 'Enter') apply(read);
        };
      else input.onchange = () => apply(read);
      wrap.append(input);
      if (property === 'alpha' && !dynamic) {
        const slider = el('input');
        slider.type = 'range';
        slider.min = 0;
        slider.max = 1;
        slider.step = 0.01;
        slider.value = value ?? 1;
        slider.setAttribute('aria-label', 'Alpha da propriedade');
        slider.oninput = () => {
          input.value = slider.value;
          this.host.preview(node, property, Number(slider.value));
        };
        slider.onchange = () => apply(() => Number(slider.value));
        wrap.append(slider);
      }
    }
    if (dynamic) {
      const parameter = el(
        'p',
        'Valor dinâmico: ' +
          value +
          ' → ' +
          JSON.stringify(node.value[property]) +
          '. ' +
          (this.host.dynamicNote?.(node, property) ||
            'Usar um literal substitui esta referência no escopo escolhido.'),
      );
      parameter.className = 'hint';
      wrap.append(parameter);
      if (/^\$[\w.]+$/.test(value))
        wrap.append(this.button('Editar parâmetro ' + value, () => this.host.parameter(node, value)));
    }
    if (explicit && this.host.allowRemove !== false)
      wrap.append(this.button('Remover override de ' + property, () => commit(undefined)));
    if (this.host.canWrite?.(node, property) === false) {
      for (const field of wrap.querySelectorAll('input,select,textarea')) field.disabled = true;
      for (const button of wrap.querySelectorAll('button'))
        if (!/^(Ver origem|Abrir documentação)/.test(button.getAttribute('aria-label') || button.textContent))
          button.disabled = true;
      wrap.title = 'Para editar esta propriedade, escolha Editar layout base.';
    }
    return wrap;
  }
  // `failed` roda depois do aviso, quando o valor não foi gravado.
  run(fn, failed) {
    try {
      return fn();
    } catch (error) {
      this.host.error(error.message);
      failed?.();
    }
  }
  children(group, node) {
    group.append(el('p', 'Filhos reais do controle. Instâncias de coleção continuam geradas pelo template.'));
    for (const child of node.kids || []) {
      const row = el('div');
      row.className = 'tool-row';
      row.append(
        this.button((child.runtimeName || child.name) + ' · ' + child.value.type, () =>
          this.host.select(child),
        ),
        this.button('Origem', () => this.host.openOrigin(child)),
        this.button('↑', () => this.host.childOperation(node, child, 'up')),
        this.button('↓', () => this.host.childOperation(node, child, 'down')),
        this.button('Duplicar filho', () => this.host.childOperation(node, child, 'duplicate')),
        this.button('Remover filho', () => this.host.childOperation(node, child, 'remove')),
        this.button('Copiar filho', () => this.host.copy(child)),
      );
      group.append(row);
    }
    group.append(
      this.button('Adicionar filho neste controle', () => this.host.addChild(node)),
      this.button('Colar como filho', () => this.host.paste(node)),
    );
    if (this.host.canWrite?.(node, 'controls') === false) {
      for (const row of group.querySelectorAll('.tool-row'))
        for (const b of row.querySelectorAll('button'))
          if (![0, 1, 6].includes([...row.children].indexOf(b))) b.disabled = true;
      for (const b of group.querySelectorAll(':scope>button')) b.disabled = true;
    }
  }
  advancedField(node, property, value) {
    const wrap = el('div'),
      open = this.button('Editar ' + property + ' em janela separada', () => {
        const dialog = el('dialog');
        dialog.className = 'studio-tool';
        dialog.ariaLabel = 'Editar ' + property;
        const input = el('textarea');
        input.value = JSON.stringify(value, null, 2);
        input.ariaLabel = 'JSON da propriedade ' + property;
        input.rows = 12;
        const close = () => {
          dialog.close();
          dialog.remove();
        };
        const apply = () => this.host.write(node, { [property]: parseFieldJSON(input.value) });
        input.onkeydown = event => {
          if (event.ctrlKey && event.key === 'Enter') this.run(apply);
        };
        dialog.append(
          el('h2', property),
          input,
          this.button('Aplicar', () => this.run(apply)),
          this.button('Fechar', close),
        );
        document.body.append(dialog);
        dialog.showModal();
      });
    open.title = open.ariaLabel = 'Editar ' + property + ' em janela separada';
    open.replaceChildren(commandIcon('format'));
    open.disabled = this.host.canWrite?.(node, property) === false;
    // Propriedade sem editor próprio também mostra o que é e abre a ajuda local quando o catálogo a conhece.
    const metadata = propertyMetadata(property),
      name = el('strong', property);
    wrap.className = 'property-editor-additional';
    wrap.append(name, open);
    if (metadata) {
      name.title = metadata.description;
      wrap.append(el('small', metadata.description));
      const help = this.helpAction(property);
      if (help) wrap.append(help);
    } else wrap.append(el('small', 'Propriedade fora do catálogo: o valor é preservado como está.'));
    return wrap;
  }

  helpAction(property) {
    const run = this.host.reference
      ? () => {
          if (!this.host.reference(property)) this.host.documentation?.(property);
        }
      : window.studio?.documentation
        ? () => (this.host.documentation || window.studio.documentation)(property)
        : null;
    if (!run) return null;
    const label = 'Abrir documentação de ' + property,
      button = this.button(label, run);
    button.title = button.ariaLabel = label;
    button.className = 'property-heading-action';
    button.replaceChildren(commandIcon('book'));
    return button;
  }
  add(node) {
    const dialog = el('dialog');
    dialog.className = 'studio-tool';
    dialog.setAttribute('aria-label', 'Adicionar propriedade');
    const search = el('input'),
      choice = el('select'),
      input = el('textarea'),
      description = el('p'),
      error = el('p');
    search.placeholder = 'Pesquisar propriedade';
    search.setAttribute('aria-label', 'Pesquisar propriedade');
    choice.setAttribute('aria-label', 'Propriedade compatível');
    input.setAttribute('aria-label', 'Valor da nova propriedade');
    const refresh = () => {
        choice.replaceChildren(
          ...Object.keys(controlProperties)
            .filter(
              key =>
                allowedControlProperty(key, node) &&
                this.host.canWrite?.(node, key) !== false &&
                key.includes(search.value.toLowerCase()),
            )
            .map(key => new Option(key, key)),
        );
        load();
      },
      load = () => {
        const spec = controlProperties[choice.value],
          // O campo começa com o valor que o controle já usa: adicionar sem mexer não muda nada (INS-023).
          suggestion = spec ? suggestedPropertyValue(node, choice.value) : { value: null };
        description.textContent = spec
          ? spec.group +
            ' · ' +
            spec.kind +
            ' — ' +
            spec.description +
            ' (' +
            suggestionOrigins[suggestion.origin] +
            ')'
          : '';
        input.value = JSON.stringify(suggestion.value ?? null, null, 2);
      };
    choice.onchange = load;
    search.oninput = refresh;
    const close = () => {
      dialog.close();
      dialog.remove();
    };
    const apply = this.button('Adicionar ao JSON', () => {
      try {
        const key = choice.value;
        if (key === 'anims') {
          close();
          this.host.animations(node);
          return;
        }
        if (key === 'controls') {
          close();
          this.host.addChild(node);
          return;
        }
        const spec = controlProperties[key],
          text = input.value;
        this.host.write(node, {
          [key]:
            spec.kind === 'string' || spec.kind === 'enum'
              ? textValue(text)
              : parseControlProperty(key, text),
        });
        close();
      } catch (e) {
        error.textContent = e.message;
      }
    });
    dialog.append(
      el('h2', 'Adicionar propriedade'),
      search,
      choice,
      description,
      input,
      error,
      apply,
      this.button('Cancelar', close),
    );
    document.body.append(dialog);
    refresh();
    dialog.showModal();
  }
}
