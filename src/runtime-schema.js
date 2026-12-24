import { identifier, evaluate } from './expression.js';
import { scenarioSchema } from './scenario-schema.js';
import { discoverCollectionSchemas, collectionBarsEditor } from './collection-discovery.js';
export function runtimeSchema(scene, registry) {
  const fields = new Map(),
    unresolved = [],
    renderers = new Set(),
    controls = scene?.items || [],
    collections = (registry ? discoverCollectionSchemas(scene, registry) : scenarioSchema(scene)).collections;
  const add = (key, row) => {
    if (
      typeof key === 'string' &&
      /^#[\w.]+$/.test(key) &&
      (!fields.has(key) ||
        (fields.get(key).node?.parent?.hidden && !row.node?.parent?.hidden) ||
        (fields.get(key).node?.hidden && !row.node?.hidden))
    )
      fields.set(key, { key, ...row });
  };
  for (const node of controls) {
    const vars = node.vars || {},
      raw = node.raw || node.value || {},
      value = node.value || raw;
    if (value.renderer) renderers.add(value.renderer);
    const bindings = Array.isArray(raw.bindings) ? raw.bindings : [];
    for (const binding of bindings) {
      const key = identifier(binding.binding_name, vars),
        target = identifier(binding.binding_name_override || binding.binding_name, vars),
        type = identifier(binding.binding_type, vars);
      if (['view', 'collection', 'collection_details'].includes(type)) continue;
      const category = /level_number|xp_level|experience_level|player_level/.test(key)
        ? 'level'
        : /exp.*progress|experience.*progress/.test(key) && target === '#clip_ratio'
          ? 'experience'
          : target === '#visible'
            ? 'visibility'
            : /ratio|alpha|count|amount|progress/.test(target)
              ? 'number'
              : target === '#text' || identifier(raw.text, vars) === key
                ? 'text'
                : 'unknown';
      add(key, {
        category,
        target,
        node,
        origin: 'binding',
        invert: category === 'experience' && target === '#clip_ratio',
      });
    }
    const text = identifier(raw.text, vars);
    if (typeof text === 'string' && text.startsWith('#') && !fields.has(text))
      add(text, {
        category: /level_number|xp_level|experience_level|player_level/.test(text) ? 'level' : 'text',
        target: '#text',
        node,
        origin: 'text',
      });
    if (node.warnings?.length) for (const message of node.warnings) unresolved.push({ node, message });
  }
  for (const [renderer, key, label] of [
    ['heart_renderer', '#health', 'Vida'],
    ['hunger_renderer', '#hunger', 'Fome'],
    ['armor_renderer', '#armor', 'Armadura'],
  ])
    if (renderers.has(renderer))
      add(key, { category: 'renderer', renderer, label, origin: 'studio-renderer', max: 20 });
  const levels = [...fields.values()].filter(f => f.category === 'level'),
    experience = [...fields.values()].filter(f => f.category === 'experience');
  for (const level of levels) {
    level.visibility = [...fields.values()].find(
      f => f.node?.key === level.node?.key && f.target === '#visible',
    )?.key;
  }
  return { fields, levels, experience, collections, renderers, unresolved };
}
export function experienceScenario(schema, level, fill) {
  const values = {};
  if (!Number.isInteger(level) || level < 0 || level > 24791)
    throw Error('Nível precisa ser um inteiro de 0 a 24791.');
  if (!Number.isFinite(fill) || fill < 0 || fill > 1) throw Error('Progresso precisa estar entre 0 e 1.');
  for (const field of schema.levels) {
    values[field.key] = String(level);
    if (field.visibility) values[field.visibility] = level > 0;
  }
  for (const field of schema.experience) values[field.key] = field.invert ? 1 - fill : fill;
  return values;
}
export class PlayerScenario {
  constructor(host) {
    this.host = host;
  }
  open() {
    const schema = runtimeSchema(this.host.scene(), this.host.registry),
      dialog = document.createElement('dialog');
    dialog.className = 'studio-tool player-scenario';
    dialog.setAttribute('aria-label', 'Cenário de jogador e HUD');
    const el = (tag, text) => {
        const n = document.createElement(tag);
        if (text) n.textContent = text;
        return n;
      },
      button = (label, fn) => {
        const b = el('button', label);
        b.onclick = () => {
          try {
            fn();
          } catch (error) {
            status.textContent = error.message;
          }
        };
        return b;
      },
      status = el('p');
    dialog.append(
      el('h2', 'Cenário de jogador e HUD'),
      el(
        'p',
        'SIMULAÇÃO · Os campos abaixo vêm dos controles e bindings desta composição. Eles não alteram o jogador nem o JSON UI.',
      ),
    );
    const bars = collectionBarsEditor(schema, this.host);
    if (bars) dialog.append(bars);
    const values = this.host.values(),
      field = (label, value, type, change) => {
        const wrap = el('label'),
          input = el('input');
        wrap.className = 'field';
        input.setAttribute('aria-label', label);
        input.type = type;
        if (type === 'checkbox') input.checked = !!value;
        else input.value = value ?? '';
        if (type === 'number') input.step = '1';
        input.oninput = () => {
          try {
            change(
              type === 'checkbox' ? input.checked : type === 'number' ? Number(input.value) : input.value,
            );
          } catch (error) {
            status.textContent = error.message;
          }
        };
        wrap.append(el('span', label), input);
        dialog.append(wrap);
        return input;
      },
      set = (key, value) => {
        values[key] = value;
        this.host.changed();
      };
    for (const level of schema.levels) {
      const initial = values[level.key] ?? evaluate(level.key, level.node?.vars || {}),
        input = field('Nível de experiência · ' + level.key, Number(initial) || 0, 'number', value => {
          if (!Number.isInteger(value) || value < 0 || value > 24791) throw Error('Nível fora do intervalo.');
          values[level.key] = String(value);
          if (level.visibility) values[level.visibility] = value > 0;
          this.host.changed();
        });
      input.min = 0;
      input.max = 24791;
      dialog.append(el('small', (level.node.runtimeName || level.node.name) + ' · binding real de texto'));
      if (level.visibility)
        field(
          'Mostrar nível · ' + level.visibility,
          values[level.visibility] ?? evaluate(level.visibility, level.node.vars),
          'checkbox',
          value => set(level.visibility, value),
        );
    }
    for (const progress of schema.experience) {
      const raw = Number(values[progress.key] ?? evaluate(progress.key, progress.node.vars)) || 0,
        input = field(
          'Progresso da experiência · ' + progress.key,
          Math.round((progress.invert ? 1 - raw : raw) * 100),
          'range',
          value => set(progress.key, progress.invert ? 1 - Number(value) / 100 : Number(value) / 100),
        );
      input.min = 0;
      input.max = 100;
      input.step = 1;
      dialog.append(
        el(
          'small',
          progress.invert
            ? 'Preenchimento = 1 − clip_ratio. O binding de recorte original é preservado.'
            : 'Progresso ligado ao controle original.',
        ),
      );
    }
    for (const item of schema.fields.values())
      if (item.category === 'renderer') {
        const input = field(
          item.label + ' · dados do renderer (simulação)',
          values[item.key] ?? item.max,
          'range',
          value => set(item.key, Number(value)),
        );
        input.min = 0;
        input.max = item.max;
        input.step = 1;
      }
    if (schema.levels.length || schema.experience.length)
      dialog.append(
        button('Exemplo: nível 25 e 60%', () => {
          Object.assign(values, experienceScenario(schema, 25, 0.6));
          this.host.changed();
          dialog.close();
          dialog.remove();
        }),
      );
    const list = el('details');
    list.append(el('summary', 'Bindings e coleções encontrados'));
    for (const item of schema.fields.values()) {
      const n = el('p', item.key + ' · ' + item.category + ' · ' + item.origin);
      if (item.node)
        n.append(
          button('Localizar controle', () => {
            this.host.select(item.node);
            dialog.close();
            dialog.remove();
          }),
        );
      list.append(n);
    }
    for (const collection of schema.collections.values()) {
      const rows = values['#' + collection.name],
        n = el(
          'p',
          collection.name +
            ' · ' +
            (Array.isArray(rows) ? rows.length : 0) +
            ' entradas simuladas · ' +
            collection.fields.size +
            ' campos',
        );
      list.append(
        n,
        button('Editar coleção ' + collection.name, () => {
          dialog.close();
          dialog.remove();
          this.host.collections(collection.name);
        }),
      );
    }
    dialog.append(list);
    if (!schema.levels.length)
      dialog.append(
        el(
          'p',
          'Nenhum binding de nível de experiência foi encontrado nesta composição. Abra a HUD completa ou confira suas dependências.',
        ),
      );
    dialog.append(
      status,
      button('Fechar', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
    return schema;
  }
}
