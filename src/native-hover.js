import { qualifyControls } from './dependency-tools.js';
import { textStyle, formattedTextLines, drawFormattedLine } from './text.js';
export const nativeHoverTypes = Object.freeze([
  'button',
  'toggle',
  'dropdown',
  'slider',
  'slider_box',
  'edit_box',
  'text_edit',
  'input_panel',
]);
export function nativeHoverConfiguration(node) {
  const rows = Array.isArray(node.value.controls) ? node.value.controls : [];
  const entry = rows
    .flatMap(row => Object.entries(row))
    .find(([key]) => key.split('@')[1] === 'common.hover_text');
  if (!entry) return null;
  const raw = entry[1],
    binding =
      Array.isArray(raw.bindings) &&
      raw.bindings.find(b => (b.target_property_name || b.binding_name_override) === '#hover_text');
  const text = binding?.source_property_name ?? raw.property_bag?.['#hover_text'] ?? '';
  return {
    text: String(text),
    source: typeof text === 'string' && /^[$#(]/.test(text) ? 'expression' : 'literal',
    width: raw.$hover_text_max_width ?? 0,
  };
}
export function nativeHoverProperties(node, options = {}) {
  if (!nativeHoverTypes.includes(node.value.type))
    throw Error('Selecione um controle interativo para o hover nativo.');
  if (options.localize)
    throw Error('common.hover_text não traduz LANG. Use o painel customizado para tradução.');
  if (node.value.controls !== undefined && !Array.isArray(node.value.controls))
    throw Error('controls dinâmicos: edite o template de origem.');
  const controls = qualifyControls(
    node.value.controls || [],
    node.origins?.controls?.data?.namespace || node.context.namespace,
  );
  const entries = controls.flatMap((row, index) =>
    Object.entries(row).map(([key, value]) => ({ key, value, index })),
  );
  const existing = entries.filter(row => row.key.split('@')[1] === 'common.hover_text');
  if (existing.length > 1)
    throw Error('Há vários hovers nativos; selecione o filho que deseja editar no JSON.');
  const prior = existing[0];
  let key = prior?.key || 'hover@common.hover_text';
  if (!prior) {
    const names = new Set(entries.map(row => row.key.split('@')[0]));
    let name = 'hover';
    while (names.has(name)) name += '_';
    key = name + '@common.hover_text';
  }
  const raw = structuredClone(prior?.value || {}),
    bindings = raw.bindings ?? [];
  if (!Array.isArray(bindings)) throw Error('O binding do hover é dinâmico; edite sua origem.');
  const targets = bindings.filter(b => (b.target_property_name || b.binding_name_override) === '#hover_text');
  if (targets.length > 1)
    throw Error('O hover usa vários bindings condicionais. Edite-os no editor de ações.');
  const text = String(options.text ?? '');
  // An explicit expression is kept verbatim. Literal strings beginning with a
  // sigil are quoted in a native expression so they cannot become bindings.
  const value =
    options.source === 'expression'
      ? text
      : /^[#$(@]/.test(text)
        ? "('" + text.replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "')"
        : text;
  const binding = {
    ...(targets[0] || {}),
    binding_type: 'view',
    source_property_name: value,
    target_property_name: '#hover_text',
  };
  const next = bindings.map(b => (b === targets[0] ? binding : b));
  if (!targets.length) next.push(binding);
  raw.bindings = next;
  if (options.width !== undefined) {
    const dynamic = typeof options.width === 'string' && /^[$#(]/.test(options.width),
      width = dynamic ? options.width : Number(options.width);
    if (!dynamic && (!Number.isFinite(width) || width < 0))
      throw Error('Largura máxima deve ser zero ou positiva.');
    raw.$hover_text_max_width = width;
  }
  const row = { [key]: raw };
  if (prior) controls[prior.index] = row;
  else controls.push(row);
  return { controls };
}

// Approximation of the engine renderer. It draws an overlay only; no extra
// controls, bindings, state or geometry are written to the document.
export function nativeHoverPanels(items, states, viewport, pointer) {
  const panels = [];
  for (const n of items) {
    if (
      n.value.renderer !== 'hover_text_renderer' ||
      n.hidden ||
      n.stateHidden ||
      n.editorHidden ||
      n.alpha <= 0
    )
      continue;
    let owner = n.parent;
    while (owner?.value && !nativeHoverTypes.includes(owner.value.type)) owner = owner.parent;
    if (!owner || !(states?.get(owner.key) || owner.interaction)?.hover) continue;
    const text = n.vars?.['#hover_text'] ?? n.value.property_bag?.['#hover_text'];
    if (
      typeof text !== 'string' ||
      !text ||
      (/^#[\w.]+$/.test(text) && !(n.vars && Object.hasOwn(n.vars, '#hover_text')))
    )
      continue;
    const style = textStyle({ font_size: 'normal' }),
      padding = 4,
      bound = Math.max(1, viewport.w - 2 * padding),
      maximum = Number(n.value.hover_text_max_width) || bound;
    const formatted = formattedTextLines({ text, font_size: 'normal' }, Math.min(bound, maximum)),
      lines = formatted.map(line => line.map(run => run.text).join(''));
    const w = Math.min(
        viewport.w,
        Math.max(12, ...formatted.map(line => line.reduce((sum, run) => sum + run.width, 0))) + padding * 2,
      ),
      h = Math.min(viewport.h, lines.length * style.lineHeight + padding * 2);
    const point = pointer || { x: owner.x + owner.w, y: owner.y },
      x = Math.max(viewport.x, Math.min(viewport.x + viewport.w - w, point.x + 10));
    const preferred = point.y - h - 6,
      y = Math.max(
        viewport.y,
        Math.min(viewport.y + viewport.h - h, preferred < viewport.y ? point.y + 12 : preferred),
      );
    panels.push({ node: n, owner, text, lines, formatted, style, padding, x, y, w, h });
  }
  return panels;
}
export function drawNativeHover(ctx, panels) {
  for (const p of panels) {
    ctx.save();
    ctx.fillStyle = '#100717f2';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = '#642699';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
    ctx.beginPath();
    ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();
    ctx.font = p.style.font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    p.formatted.forEach((line, i) =>
      drawFormattedLine(ctx, line, p.x + p.padding, p.y + p.padding + i * p.style.lineHeight, {
        color: '#fff',
        shadow: true,
      }),
    );
    ctx.restore();
  }
}
