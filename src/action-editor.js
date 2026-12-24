import { buttonAnimationConnection } from './button-animation-connection.js';
import {
  actionMapping,
  bindingConnection,
  replaceCondition,
  conditionExpression,
  actionDependencies,
  actionRows,
} from './actions.js';
import { propertyEnums } from './ui-schema.js';
import {
  animationReferences,
  animationAttachmentProperties,
  animationDetachmentProperties,
  referencedProperties,
  writtenOnControl,
} from './animation-binding.js';

function element(tag, text) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
}
function field(label, value = '', choices) {
  const wrap = element('label'),
    input = element(choices ? 'select' : 'input');
  wrap.className = 'field';
  wrap.append(element('span', label));
  input.setAttribute('aria-label', label);
  if (choices) for (const choice of choices) input.append(new Option(choice, choice));
  input.value = value;
  wrap.append(input);
  return { wrap, input };
}
function button(text, run) {
  const b = element('button', text);
  b.type = 'button';
  b.onclick = run;
  return b;
}
function section(title) {
  const s = element('fieldset');
  s.append(element('legend', title));
  return s;
}

export class ActionEditor {
  constructor(host) {
    this.host = host;
    this.dialog = element('dialog');
    this.dialog.className = 'studio-tool action-editor';
    this.dialog.setAttribute('aria-label', 'Interações e ações');
    document.body.append(this.dialog);
  }
  open(node) {
    this.node = node;
    this.owner = this.host.document();
    this.value = structuredClone(node.raw);
    this.pending = {};
    this.connection = null;
    this.message = element('p');
    this.message.setAttribute('role', 'status');
    this.dialog.replaceChildren(
      element('h2', 'Interações e ações · ' + node.runtimeName),
      element(
        'p',
        'Mapeamentos, bindings e animações são gravados no JSON. Eventos externos precisam existir no Minecraft ou no add-on; a prévia só simula seus dados.',
      ),
    );
    this.renderButtonConnection();
    this.renderMappings();
    this.renderBindings();
    this.renderCondition();
    this.renderParameters();
    this.renderAnimations();
    const dependencies = element('details');
    dependencies.append(element('summary', 'Dependências e limites de runtime'));
    const pre = element('pre');
    pre.textContent = JSON.stringify(actionDependencies(this.value), null, 2);
    dependencies.append(pre);
    this.json = element('pre');
    this.json.className = 'change-preview';
    this.dialog.append(
      dependencies,
      this.json,
      this.message,
      button('Aplicar ações', () =>
        this.safe(() => {
          if (this.owner !== this.host.document())
            throw Error('O documento mudou; abra a ferramenta novamente.');
          if (this.connection)
            this.host.connect(
              this.node,
              this.connection.target,
              this.connection.reference,
              this.pending,
              this.connection.options,
            );
          else this.host.apply(this.node, this.pending);
          this.dialog.close();
        }),
      ),
      button('Cancelar', () => this.dialog.close()),
    );
    this.preview();
    this.dialog.showModal();
  }
  safe(run) {
    try {
      return run();
    } catch (e) {
      this.message.textContent = e.message;
    }
  }
  set(key, value) {
    this.pending[key] = value;
    this.preview();
  }
  dynamicGroup(group, property) {
    if (this.value[property] === undefined || Array.isArray(this.value[property])) return false;
    group.append(
      element(
        'p',
        property +
          ' é dinâmico. A ferramenta preserva a referência; edite seu parâmetro ou template de origem.',
      ),
      button('Editar origem de ' + property, () =>
        this.safe(() => {
          this.dialog.close();
          this.host.origin?.(this.node, property);
        }),
      ),
    );
    this.dialog.append(group);
    return true;
  }
  preview() {
    if (this.json)
      this.json.textContent = JSON.stringify(
        { properties: this.pending, ...(this.connection ? { connection: this.connection.plan } : {}) },
        null,
        2,
      );
  }
  renderButtonConnection() {
    if (!['button', 'toggle'].includes(this.node.value.type) || !this.host.connect) return;
    const toggle = this.node.value.type === 'toggle',
      group = section((toggle ? 'Toggle' : 'Botão') + ' → Tocar animação em outro controle');
    const trigger = field('Estado que dispara a animação', 'on', ['on', 'off']);
    if (toggle) {
      trigger.input.options[0].textContent = 'Ao ativar';
      trigger.input.options[1].textContent = 'Ao desativar';
      group.append(trigger.wrap);
    }
    // Use instance identity, not the alias alone: repeated names stay distinct.
    const targets = element('select'),
      animations = element('select');
    targets.setAttribute('aria-label', 'Controle de destino da ação');
    animations.setAttribute('aria-label', 'Animação da ação');
    for (const node of this.host.scene().items)
      targets.append(new Option((node.runtimeName || node.name) + ' · ' + node.path.join('/'), node.key));
    targets.value = this.node.key;
    for (const [ref, definition] of this.host.registry.references)
      if (definition.value.anim_type) animations.append(new Option(ref, ref));
    const hint = element(
      'p',
      'Gera evento de botão, play_event e vínculo nativos. A definição original da animação é preservada; a nova conexão usa uma cópia local. Não altera bindings arbitrários por clique.',
    );
    group.append(
      hint,
      element('label', 'Destino'),
      targets,
      element('label', 'Animação'),
      animations,
      button('Preparar ação de animação', () =>
        this.safe(() => {
          const destination = this.host.scene().items.find(n => n.key === targets.value);
          if (!destination) throw Error('Selecione um destino disponível.');
          const plan = buttonAnimationConnection(
            this.owner,
            this.node,
            destination,
            animations.value,
            this.host.registry,
            { trigger: trigger.input.value },
          );
          this.connection = {
            target: destination,
            reference: animations.value,
            plan,
            options: { trigger: trigger.input.value },
          };
          this.message.textContent =
            'Conexão preparada: ' +
            this.node.runtimeName +
            ' → ' +
            plan.event +
            ' → ' +
            destination.runtimeName +
            (plan.reusesEvent
              ? ' · evento existente preservado; outros vínculos ao mesmo evento também podem responder.'
              : '');
          this.preview();
        }),
      ),
    );
    this.dialog.append(group);
  }
  renderMappings() {
    const group = section('Eventos do botão · exportável com handler de runtime'),
      list = element('div');
    if (this.dynamicGroup(group, 'button_mappings')) return;
    let rows = actionRows(this.value.button_mappings, 'button_mappings');
    const refresh = () => {
      list.replaceChildren();
      rows.forEach((row, i) => {
        const line = element('div');
        line.className = 'tool-row';
        line.append(
          element('code', row.from_button_id + ' → ' + row.to_button_id + ' · ' + row.mapping_type),
          button('Remover mapeamento ' + (i + 1), () => {
            rows.splice(i, 1);
            this.set('button_mappings', rows);
            refresh();
          }),
        );
        list.append(line);
      });
    };
    refresh();
    const from = field('Evento de entrada', 'button.menu_select'),
      to = field('Evento de saída', ''),
      type = field('Tipo de evento', 'pressed', propertyEnums.mapping_type);
    group.append(
      list,
      from.wrap,
      to.wrap,
      type.wrap,
      button('Adicionar mapeamento', () =>
        this.safe(() => {
          rows.push(actionMapping(from.input.value, to.input.value, type.input.value));
          this.set('button_mappings', rows);
          refresh();
        }),
      ),
    );
    this.dialog.append(group);
  }
  renderBindings() {
    const group = section('Conexões de dados'),
      list = element('div');
    if (this.dynamicGroup(group, 'bindings')) return;
    let rows = actionRows(this.value.bindings, 'bindings');
    const refresh = () => {
      list.replaceChildren();
      rows.forEach((row, i) => {
        const line = element('div');
        line.className = 'tool-row';
        line.append(
          element('code', JSON.stringify(row)),
          button('Remover binding ' + (i + 1), () => {
            rows.splice(i, 1);
            this.set('bindings', rows);
            refresh();
          }),
        );
        list.append(line);
      });
    };
    refresh();
    const type = field(
        'Tipo de conexão',
        'global',
        propertyEnums.binding_type.filter(type => type !== 'none'),
      ),
      source = field('Propriedade de origem', '#toggle_state'),
      target = field('Propriedade de destino', '#visible'),
      collection = field('Coleção de origem', ''),
      control = field('Controle de origem', '');
    const ids = 'action-controls-' + Math.random().toString(36).slice(2),
      names = element('datalist');
    names.id = ids;
    for (const n of this.host.scene().items) names.append(new Option(n.runtimeName, n.runtimeName));
    control.input.setAttribute('list', ids);
    group.append(
      list,
      type.wrap,
      source.wrap,
      target.wrap,
      control.wrap,
      names,
      collection.wrap,
      button('Conectar propriedades', () =>
        this.safe(() => {
          rows = structuredClone(this.pending.bindings || rows);
          rows.push(
            bindingConnection({
              type: type.input.value,
              source: source.input.value,
              target: target.input.value,
              control: control.input.value,
              collection: collection.input.value,
            }),
          );
          this.set('bindings', rows);
          refresh();
        }),
      ),
    );
    this.dialog.append(group);
  }
  renderCondition() {
    const group = section('Construtor de condição'),
      rows = element('div'),
      join = field('Combinar condições', 'all', ['all', 'any']),
      target = field('Destino da condição', '#visible', ['#visible', '#enabled']),
      origin = field('Ler de controle (opcional)', '');
    const conditions = [];
    const add = () => {
      const line = element('div');
      line.className = 'condition-row';
      const symbol = field('Binding ou variável', '#toggle_state'),
        operator = field('Comparação', '=', ['=', '!=', '<', '<=', '>', '>=']),
        value = field('Valor comparado', 'true'),
        negate = field('Negar condição', 'false', ['false', 'true']);
      const entry = { line, symbol, operator, value, negate };
      conditions.push(entry);
      line.append(
        symbol.wrap,
        operator.wrap,
        value.wrap,
        negate.wrap,
        button('Excluir condição', () => {
          conditions.splice(conditions.indexOf(entry), 1);
          line.remove();
        }),
      );
      rows.append(line);
    };
    add();
    group.append(
      join.wrap,
      rows,
      button('Mais uma condição', add),
      origin.wrap,
      target.wrap,
      button('Usar condição no JSON', () =>
        this.safe(() => {
          const children = conditions.map(row => {
            let v;
            try {
              v = JSON.parse(row.value.input.value);
            } catch {
              v = row.value.input.value;
            }
            let condition = {
              kind: 'compare',
              operator: row.operator.input.value,
              left: { kind: 'symbol', name: row.symbol.input.value },
              right: { kind: 'literal', value: v },
            };
            if (row.negate.input.value === 'true') condition = { kind: 'not', child: condition };
            return condition;
          });
          const condition = { kind: join.input.value, children },
            bindings = replaceCondition(
              actionRows(this.pending.bindings ?? this.value.bindings, 'bindings'),
              condition,
              target.input.value,
              { sourceControl: origin.input.value || undefined },
            );
          this.set('bindings', bindings);
          this.message.textContent =
            'Expressão nativa: ' +
            conditionExpression(condition) +
            ' · os valores de origem precisam existir no runtime.';
        }),
      ),
    );
    this.dialog.append(group);
  }
  renderParameters() {
    const type = this.node.value.type;
    if (!['toggle', 'dropdown', 'slider', 'edit_box', 'text_edit'].includes(type)) return;
    const group = section('Configuração do controle');
    const keys =
      type === 'toggle' || type === 'dropdown'
        ? ['$toggle_name', '$toggle_state_binding_name', '$toggle_on_button', '$toggle_off_button']
        : type === 'slider'
          ? ['$slider_name', '$slider_value_binding_name']
          : ['$text_box_name', '$text_edit_box_content_binding_name'];
    for (const key of keys) {
      const input = field(key, this.node.vars[key] ?? this.value[key] ?? '');
      input.input.onchange = () => this.set(key, input.input.value);
      group.append(input.wrap);
    }
    this.dialog.append(group);
  }
  renderAnimations() {
    const group = section('Animações vinculadas'),
      select = element('select');
    if (this.dynamicGroup(group, 'anims')) return;
    select.setAttribute('aria-label', 'Vincular animação ao controle');
    let existing = animationReferences(this.value);
    for (const ref of this.host.catalog?.().animations ||
      [...this.host.registry.references]
        .filter(([, definition]) => definition.value.anim_type)
        .map(([ref]) => ref))
      select.append(new Option('@' + ref, '@' + ref));
    const list = element('div'),
      refresh = () => {
        list.replaceChildren();
        existing.forEach(ref =>
          list.append(
            button(ref + ' · remover', () =>
              this.safe(() => {
                const target = { ...this.node, raw: { ...this.value, ...this.pending } };
                if (
                  referencedProperties(target, ref).some(
                    property =>
                      !Object.hasOwn(this.pending, property) && !writtenOnControl(this.node, property),
                  )
                )
                  throw Error(
                    'Esta animação vem da definição herdada. Remova pela faixa dela na timeline, onde dá para escolher o valor deste controle.',
                  );
                for (const [property, value] of Object.entries(animationDetachmentProperties(target, ref)))
                  this.set(property, value);
                existing = animationReferences({ ...this.value, ...this.pending });
                refresh();
              }),
            ),
          ),
        );
      };
    refresh();
    group.append(
      list,
      select,
      button('Vincular animação', () =>
        this.safe(() => {
          if (select.value && !existing.includes(select.value)) {
            const definition = this.host.registry.lookup(select.value.slice(1), this.node.context),
              native =
                definition &&
                this.host.registry.resolve(
                  definition.name,
                  definition.value,
                  definition.data,
                  new Set(),
                  this.node.vars,
                ).value;
            if (!native?.anim_type) throw Error('Definição de animação indisponível.');
            const values = animationAttachmentProperties(
              { ...this.node, raw: { ...this.value, ...this.pending } },
              select.value,
              native.anim_type,
              { registry: this.host.registry },
            );
            Object.assign(this.pending, values);
            this.preview();
            existing = animationReferences({ ...this.value, ...this.pending });
            refresh();
          }
        }),
      ),
      button('Criar / editar na timeline', () => {
        this.dialog.close();
        this.host.animations(this.node);
      }),
    );
    this.dialog.append(group);
  }
}
