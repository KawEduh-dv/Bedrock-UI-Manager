import { typographyRows, typographyScope, typographyTarget } from './control-typography.js';

const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
function colorField(row, commit) {
  const line = el('div'),
    parts = Array.isArray(row.value) ? row.value : [1, 1, 1];
  line.className = 'property-vector';
  const inputs = parts.map((part, index) => {
    const input = el('input');
    input.type = 'number';
    input.min = '0';
    input.max = '1';
    input.step = '.01';
    input.value = part;
    input.setAttribute('aria-label', row.label + ' ' + ['R', 'G', 'B', 'A'][index]);
    return input;
  });
  for (const input of inputs) {
    input.onchange = () => {
      const color = inputs.map(item => Number(item.value));
      if (color.every(part => Number.isFinite(part) && part >= 0 && part <= 1)) commit(color);
    };
    line.append(input);
  }
  return line;
}
function field(row, commit) {
  if (row.kind === 'color') return colorField(row, commit);
  const input = el(row.kind === 'select' ? 'select' : 'input');
  input.setAttribute('aria-label', row.label);
  if (row.kind === 'select') {
    input.append(new Option('herdado / padrão', ''));
    for (const choice of row.choices) input.append(new Option(choice, choice));
    if (typeof row.value === 'string' && row.value && !row.choices.includes(row.value))
      input.append(new Option(row.value, row.value));
    input.value = typeof row.value === 'string' ? row.value : '';
  } else {
    if (row.kind === 'number') {
      input.type = 'number';
      input.step = '.1';
      input.min = '0';
    }
    input.value = row.value ?? '';
  }
  input.onchange = () => {
    const text = input.value;
    if (row.kind === 'number' && text !== '' && !Number.isFinite(Number(text))) return;
    commit(text === '' ? undefined : row.kind === 'number' ? Number(text) : text);
  };
  return input;
}
// Seção do Inspector para o texto de um controle. Os campos mostram o label que vale
// agora e gravam por host.apply, que sabe em qual arquivo e em qual escopo escrever.
export function typographyInspector(host, node) {
  const target = typographyTarget(node);
  if (!target) return null;
  const rows = typographyRows(target);
  if (!rows.length) return null;
  const section = el('details');
  section.className = 'ins-group typography-inspector';
  section.dataset.inspectorGroup = 'typography';
  section.open = true;
  section.setAttribute('aria-label', 'Texto e tipografia');
  section.append(el('summary', 'Texto e tipografia'));
  if (target.labels.length > 1)
    section.append(
      el(
        'p',
        'Vale para os ' +
          target.labels.length +
          ' estados de ' +
          (target.owner.runtimeName || target.owner.name) +
          '.',
      ),
    );
  for (const row of rows) {
    const wrap = el('div'),
      scope = el('small', typographyScope(row));
    wrap.className = 'property-editor';
    wrap.dataset.typography = row.property;
    wrap.append(
      el('strong', row.label),
      field(row, value => host.apply(row, value)),
      scope,
    );
    if (row.locked) for (const input of wrap.querySelectorAll('input,select')) input.disabled = true;
    section.append(wrap);
  }
  return section;
}
