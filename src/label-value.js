// Presentation of numeric text supplied by a binding/expression. Do not change
// the binding's stored value: the same text may also be part of a texture path.
export function labelValue(value, bound = false) {
  const text = String(value ?? '');
  return bound && /^[+-]?\d+(?:\.\d+)?$/.test(text) ? text.replace(/^([+-]?)0+(?=\d)/, '$1') : text;
}
export function boundLabel(raw, updates) {
  return (typeof raw.text === 'string' && /^[#(]/.test(raw.text)) || Object.hasOwn(updates, 'text');
}
