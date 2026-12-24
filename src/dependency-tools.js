import { flowContext, detachFlowPatch } from './flow-edit.js';
import { Document, get } from './model.js';
import { evaluate } from './expression.js';
import { protectedTargetError } from './local-property.js';
import { appliedControlOperation, hasControlOperations, operationsEntry } from './override-plan.js';
export function dependencyValue(raw, vars, mode, adjust = [0, 0]) {
  if (mode === 'dependent') return raw;
  const resolved = evaluate(raw, vars),
    unresolved = x =>
      (typeof x === 'string' && /^[#$(@]/.test(x)) || (Array.isArray(x) && x.some(unresolved));
  if (unresolved(resolved)) throw Error('Valor não resolvido. Expressão original preservada.');
  if (mode === 'independent') return resolved;
  if (!Array.isArray(raw) || raw.length !== 2 || !Array.isArray(resolved) || !resolved.every(Number.isFinite))
    throw Error(
      'Ajuste parcial requer dois eixos numéricos explícitos. Uma variável que contém o vetor inteiro deve ser preservada ou resolvida como literal.',
    );
  return raw.map((v, i) => {
    const delta = Number(adjust[i]) || 0;
    if (!delta) return v;
    if (typeof v === 'number') return v + delta;
    if (typeof v === 'string' && /^\$[\w.]+$/.test(v) && typeof evaluate(v, vars) === 'number')
      return '(' + v + (delta < 0 ? ' - ' : ' + ') + Math.abs(delta) + ')';
    throw Error('Eixo não suporta ajuste aritmético seguro.');
  });
}
export function detachPatch(document, n) {
  const context = flowContext(n);
  return detachFlowPatch(document, context, context?.child).patches;
}
export function qualifyControls(value, namespace) {
  if (Array.isArray(value)) return value.map(v => qualifyControls(v, namespace));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [
        key.replace(/@([\w]+)$/, '@' + namespace + '.$1'),
        qualifyControls(v, namespace),
      ]),
    );
  return typeof value === 'string' ? value.replace(/^@([\w]+)$/, '@' + namespace + '.$1') : value;
}
// Reordenar dentro do mesmo namespace não muda o que uma referência curta aponta,
// então a lista segue como foi escrita. Só quem muda de arquivo precisa qualificar.
export function editableControls(node) {
  const namespace = node.origins?.controls?.data?.namespace || node.context?.namespace,
    controls = node.raw?.controls || [];
  if (node.editable && namespace === node.context?.namespace && !node.controlOrigins)
    return structuredClone(controls);
  // Lista montada por `modifications` mistura namespaces: cada item vale pelo arquivo dele.
  return node.controlOrigins ? qualifyNodeControls(node) : qualifyControls(controls, namespace);
}
// A cópia de um item herdado já traz o resultado das operações dele. Elas ficam só na
// origem: repetir na cópia inseriria tudo de novo. Nunca vale para a declaração do arquivo.
export function materializedControlProperties(declaration, controls) {
  if (!hasControlOperations(declaration)) return { controls };
  const remaining = declaration.modifications.filter(m => !appliedControlOperation(m));
  return { controls, modifications: remaining.length ? remaining : undefined };
}
export function qualifyNodeControls(node) {
  const controls = Array.isArray(node.raw?.controls) ? node.raw.controls : node.value?.controls;
  if (!Array.isArray(controls)) return controls;
  const fallback = node.origins?.controls?.data?.namespace || node.context?.namespace;
  return controls.map((entry, index) =>
    qualifyControls(entry, node.controlOrigins?.[index]?.data?.namespace || fallback),
  );
}
// Cópia da cadeia herdada até o ancestral do arquivo. `target` é o item do controle
// dentro da cópia, para quem chama aplicar a mudança antes de pedir os patches. Uma chave
// que já monta a lista de um ancestral encerra a cadeia: a cópia entra nela como mais uma
// operação, porque copiar a lista do pai repetiria as operações sobre o resultado delas.
export function localOverrideCopy(document, n) {
  const chain = [];
  let node = n,
    entry = null;
  while (node && !node.editable) {
    entry = node === n ? null : operationsEntry(document, node);
    if (entry) break;
    chain.unshift(node);
    node = node.parent;
  }
  if (chain.some(c => c.path.includes('$factory') || c.path.includes('$preview')))
    throw Error(
      'Esta instância é gerada por coleção/factory. Edite o template na origem ou seus dados de cenário.',
    );
  if (!node?.editable && !entry)
    throw Error(
      'Este controle vem de outro arquivo e nada na cadeia dele está neste arquivo, então não há onde gravar. Abra o arquivo do pack que tem o namespace ' +
        (n.context?.namespace || 'dele') +
        '.',
    );
  const controls = qualifyNodeControls(node);
  if (!Array.isArray(controls)) throw Error('Origem de controles indisponível.');
  let list = controls,
    target;
  for (let i = 0; i < chain.length; i++) {
    const c = chain[i],
      index = c.path.at(-2),
      name = Object.keys(list[index] || {}).find(k => k.split('@')[0] === c.path.at(-1).split('@')[0]);
    if (!name || !list[index]?.[name]) throw Error('Caminho de herança ambíguo.');
    if (i < chain.length - 1) {
      list[index][name] = {
        ...list[index][name],
        ...materializedControlProperties(list[index][name], qualifyNodeControls(c) || []),
      };
      list = list[index][name].controls;
    } else target = list[index][name] = { ...list[index][name] };
  }
  return {
    target,
    patches() {
      const path = entry?.path || node.path,
        declaration = get(document.data, path);
      if (!hasControlOperations(declaration)) return [{ path: [...path, 'controls'], value: controls }];
      // A declaração monta a lista com `modifications`: a cópia entra como mais uma
      // operação, porque `controls` substituiria tudo e nenhuma delas pode sumir.
      const copied = controls[chain[0].path.at(-2)];
      return [
        {
          path: [...path, 'modifications', declaration.modifications.length],
          value: {
            array_name: 'controls',
            operation: 'replace',
            control_name: Object.keys(copied)[0].split('@')[0],
            value: [copied],
          },
          isArrayInsertion: true,
        },
      ];
    },
  };
}
export function localOverridePatch(document, n) {
  if (n.editable) return [{ path: n.path, value: { ...structuredClone(get(document.data, n.path)) } }];
  return localOverrideCopy(document, n).patches();
}
export class DependencyTools {
  constructor(host) {
    this.host = host;
  }
  open() {
    const { document, path, node } = this.host.selection();
    if (!node || !get(document.data, path)) throw Error('Selecione um controle.');
    const d = window.document.createElement('dialog');
    d.className = 'operation-preview';
    const el = (tag, text) => {
      const e = window.document.createElement(tag);
      if (text) e.textContent = text;
      return e;
    };
    const prop = el('select');
    prop.setAttribute('aria-label', 'Propriedade da dependência');
    for (const p of ['size', 'offset', 'alpha', 'color', 'text', 'texture', 'visible'])
      prop.append(new Option(p, p));
    const mode = el('select');
    mode.setAttribute('aria-label', 'Modo de dependência');
    for (const [l, v] of [
      ['Dependente', 'dependent'],
      ['Semi-independente', 'semi'],
      ['Independente', 'independent'],
    ])
      mode.append(new Option(l, v));
    const x = el('input'),
      y = el('input');
    for (const [input, label] of [
      [x, 'Ajuste horizontal'],
      [y, 'Ajuste vertical'],
    ]) {
      input.type = 'number';
      input.value = 0;
      input.setAttribute('aria-label', label);
    }
    const out = el('pre'),
      error = el('p');
    let value;
    const refresh = () => {
      try {
        const raw = get(document.data, [...path, prop.value]);
        value = dependencyValue(raw, node.vars, mode.value, [Number(x.value), Number(y.value)]);
        out.textContent = JSON.stringify(
          {
            propriedade: prop.value,
            original: raw,
            variaveis: JSON.stringify(raw)?.match(/\$[\w.]+/g) || [],
            resolvido: evaluate(raw, node.vars),
            resultado: value,
          },
          null,
          2,
        );
        error.textContent = '';
      } catch (e) {
        value = undefined;
        error.textContent = e.message;
      }
    };
    for (const input of [prop, mode, x, y]) input.oninput = refresh;
    const apply = el('button', 'Aplicar');
    apply.onclick = () => {
      refresh();
      if (value === undefined) return;
      try {
        if (document.readOnly) this.host.write(node, { [prop.value]: value });
        else {
          document.edit([...path, prop.value], value);
          this.host.changed();
        }
      } catch (e) {
        error.textContent = e.message;
        return;
      }
      d.close();
      d.remove();
    };
    const cancel = el('button', 'Cancelar');
    cancel.onclick = () => {
      d.close();
      d.remove();
    };
    d.append(el('h2', 'Gerenciar dependência'), prop, mode, ' X ', x, ' Y ', y, out, error, apply, cancel);
    window.document.body.append(d);
    refresh();
    d.showModal();
  }
  variables() {
    const selection = this.host.selection(),
      document = selection.document,
      path = selection.path || [],
      raw = get(document.data, path) || document.data;
    const d = window.document.createElement('dialog');
    d.className = 'operation-preview';
    const el = (tag, text) => {
      const e = window.document.createElement(tag);
      if (text) e.textContent = text;
      return e;
    };
    const title = el('h2', 'Variáveis locais · ' + (path.at(-1) || document.name)),
      list = el('pre'),
      name = el('input'),
      value = el('textarea'),
      message = el('p');
    name.setAttribute('aria-label', 'Nome da variável local');
    name.placeholder = '$minha_variavel';
    value.setAttribute('aria-label', 'Valor JSON da variável');
    const refresh = () =>
      (list.textContent = JSON.stringify(
        Object.fromEntries(Object.entries(get(document.data, path) || {}).filter(([k]) => k.startsWith('$'))),
        null,
        2,
      ));
    const action = (label, run) => {
      const b = el('button', label);
      b.onclick = () => {
        try {
          run();
          refresh();
          this.host.changed();
        } catch (e) {
          message.textContent = e.message;
        }
      };
      return b;
    };
    const key = () => {
      if (!/^\$[\w.]+$/.test(name.value)) throw Error('Nome deve começar por $.');
      return name.value;
    };
    d.append(
      title,
      el(
        'p',
        'Declaração no controle/arquivo selecionado. Definições externas permanecem externas. Use o navegador Bindings / usos para rastrear referências.',
      ),
      list,
      name,
      value,
      action('Criar / editar variável', () => {
        if (!document.readOnly) document.edit([...path, key()], JSON.parse(value.value));
        else if (selection.node) this.host.write(selection.node, { [key()]: JSON.parse(value.value) });
        else throw protectedTargetError(document);
      }),
      action('Encontrar referências', () => {
        const k = key();
        message.textContent = document.text.split(k).length - 1 + ' ocorrências no arquivo atual';
        this.host.trace(k);
      }),
      action('Renomear variável', () => {
        if (document.readOnly) throw protectedTargetError(document);
        const old = key(),
          next = prompt('Novo nome da variável', old);
        if (next === null) return;
        if (!/^\$[\w.]+$/.test(next) || Object.hasOwn(raw, next))
          throw Error('Novo nome inválido ou já declarado.');
        let declarations = 0;
        const count = v => {
          if (v && typeof v === 'object')
            for (const [k, x] of Object.entries(v)) {
              if (k.split('|')[0] === old) declarations++;
              count(x);
            }
        };
        count(document.data);
        if (declarations !== 1)
          throw Error(
            'Há declarações em outros escopos. Renomeie manualmente pelo editor para preservar o sombreamento.',
          );
        const patches = [],
          replace = (v, p) => {
            if (typeof v === 'string' && (v === old || v.startsWith('('))) {
              const pattern = new RegExp('\\' + old + '(?![\\w.])', 'g'),
                text = v.replace(pattern, next);
              if (text !== v) patches.push({ path: p, value: text });
            } else if (v && typeof v === 'object')
              for (const [k, x] of Object.entries(v)) replace(x, [...p, Array.isArray(v) ? Number(k) : k]);
          };
        replace(document.data, []);
        const draft = new Document({ text: document.text });
        draft.editMany(patches);
        draft.rename([...path, old], next);
        document.setText(draft.text);
        name.value = next;
      }),
      action('Remover variável', () => {
        if (document.readOnly) throw protectedTargetError(document);
        const k = key();
        if (document.text.split(k).length - 1 > 1)
          throw Error('Variável ainda referenciada. Remoção bloqueada.');
        document.edit([...path, k], undefined);
      }),
      message,
      action('Fechar', () => {
        d.close();
        d.remove();
      }),
    );
    window.document.body.append(d);
    refresh();
    d.showModal();
  }
}
