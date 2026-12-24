import { allowedControlProperty, controlProperties, parseControlProperty } from './control-properties.js';
import { parseFieldJSON } from './pending-field-edit.js';

// Tipos de valor que um único campo de texto edita sem perder nada. Listas e objetos, como
// bindings e controls, ficam para o editor de cada controle.
const editable = new Set(['vector', 'number', 'boolean', 'enum', 'string']);
const dynamic = text => /^[#$(@]/.test(text);
const show = value => (value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value));

/**
 * Propriedades do painel da seleção múltipla: as que o Inspector edita e que valem para todos
 * os selecionados, na ordem do painel de um controle.
 *
 * Exemplo: uma image e um label.
 *   commonProperties([image, label]); // ['size', 'offset', ..., 'alpha', ...] sem texture nem text
 *
 * Exemplo: dois labels.
 *   commonProperties([a, b]).includes('text_alignment'); // true
 *
 * Avisos:
 * - grid_position só entra se todos forem filhos estáticos de grid, como no painel de um controle.
 * - color entra com a mesma conferência de RGB do painel.
 */
export function commonProperties(nodes) {
  return Object.keys(controlProperties).filter(
    key =>
      (editable.has(controlProperties[key].kind) || key === 'color') &&
      nodes.length > 0 &&
      nodes.every(node => allowedControlProperty(key, node)),
  );
}

/**
 * Valor de uma propriedade nos selecionados, como texto para o campo. Valores diferentes vêm
 * como `mixed`, com texto vazio, para o campo não mostrar o valor de um só.
 *
 * Exemplo:
 *   commonValue([a, b], 'alpha'); // { mixed: false, text: '0.5' }
 *   commonValue([a, b], 'offset'); // { mixed: true, text: '' }
 */
export function commonValue(nodes, key) {
  const texts = nodes.map(node => show(node.value?.[key]));
  return texts.every(text => text === texts[0])
    ? { mixed: false, text: texts[0] ?? '' }
    : { mixed: true, text: '' };
}

/**
 * Lê o texto do campo com as regras do Inspector. Lança Error com a frase para a pessoa.
 *
 * Exemplo:
 *   parseCommonValue('alpha', '0,5'); // 0.5
 *   parseCommonValue('alpha', '7'); // Error('Valor numérico fora da faixa válida para alpha.')
 *
 * Avisos:
 * - Referência (`$`, `#`, `@`) e expressão passam como texto, como no painel de um controle.
 * - Valor fora da lista de uma propriedade de escolha é recusado.
 */
export function parseCommonValue(key, text) {
  const spec = controlProperties[key];
  if (!spec) throw Error('Escolha uma propriedade da lista.');
  const trimmed = String(text ?? '').trim();
  if (!trimmed) throw Error('Informe um valor para aplicar a todos.');
  if (dynamic(trimmed)) return trimmed;
  if (spec.choices && spec.kind !== 'boolean') {
    let value = trimmed;
    try {
      value = JSON.parse(trimmed);
    } catch {}
    if (!spec.choices.includes(value))
      throw Error('Escolha um destes valores: ' + spec.choices.join(', ') + '.');
    return value;
  }
  if (key === 'color') {
    const value = parseFieldJSON(trimmed);
    if (
      !Array.isArray(value) ||
      ![3, 4].includes(value.length) ||
      !value.every(part => Number.isFinite(part) && part >= 0 && part <= 1)
    )
      throw Error('Use valores RGB/RGBA entre 0 e 1.');
    return value;
  }
  return parseControlProperty(key, trimmed);
}
