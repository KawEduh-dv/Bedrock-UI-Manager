export function dynamicText(n) {
  return (
    (typeof n.raw.text === 'string' && /^[#$(@]/.test(n.raw.text)) ||
    (Array.isArray(n.raw.bindings) &&
      n.raw.bindings.some(
        b =>
          b.binding_name_override === '#text' ||
          b.target_property_name === '#text' ||
          b.binding_name === '#text',
      ))
  );
}
export function labelEditor(n, host) {
  const section = document.createElement('section');
  section.className = 'ins-group label-editor';
  section.setAttribute('aria-label', 'Editor rápido de texto');
  const title = document.createElement('h3');
  title.textContent = 'TEXTO REAL';
  const source = document.createElement('p');
  source.className = 'hint';
  source.textContent =
    // Frase fixa e nome à parte, para a tradução (D126, UX-26).
    'Destino: instância local no documento ativo (override independente) · Origem: ' + host.source;
  const resolved = document.createElement('output');
  resolved.textContent = 'Texto exibido: ' + String(n.value.text ?? '');
  const field = document.createElement('textarea');
  field.rows = 3;
  field.setAttribute('aria-label', 'Texto do label');
  field.value = String(n.value.text ?? '');
  field.confirmEdit = () => host.apply(field.value, false);
  const apply = document.createElement('button');
  apply.textContent = 'Aplicar texto ao JSON';
  apply.onclick = () => host.apply(field.value, false);
  section.append(title, source, resolved, field, apply);
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent =
    'Referência original: ' +
    String(n.raw.text ?? n.value.text ?? '') +
    (dynamicText(n)
      ? ' · Binding/expressão: substituir exige confirmação.'
      : ' · Uma chave de tradução será substituída por texto literal somente ao aplicar.');
  section.append(hint);
  const simulation = document.createElement('details'),
    summary = document.createElement('summary');
  summary.textContent = 'Valor de teste — somente simulação';
  const test = document.createElement('textarea');
  test.rows = 2;
  test.setAttribute('aria-label', 'Simular texto dinâmico');
  test.value = String(n.value.text ?? '');
  const simulate = document.createElement('button');
  simulate.textContent = 'Simular texto na prévia';
  simulate.onclick = () => host.apply(test.value, true);
  const restore = document.createElement('button');
  restore.textContent = 'Restaurar texto dinâmico';
  restore.onclick = host.restore;
  simulation.append(summary, test, simulate, restore);
  section.append(simulation);
  return section;
}
