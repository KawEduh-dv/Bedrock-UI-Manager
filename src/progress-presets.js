export const progressPresets = [
  {
    id: 'experience',
    name: 'Barra de experiência',
    empty: 'textures/ui/experiencebarempty',
    full: 'textures/ui/experiencebarfull',
    size: [182, 5],
  },
  {
    id: 'boss',
    name: 'Boss bar',
    empty: 'textures/ui/empty_progress_bar',
    full: 'textures/ui/filled_progress_bar',
    size: [182, 5],
  },
  {
    id: 'custom',
    name: 'Barra de progresso',
    empty: 'textures/ui/empty_progress_bar',
    full: 'textures/ui/filled_progress_bar',
    size: [160, 8],
  },
];
export function progressPreset(id) {
  const preset = progressPresets.find(p => p.id === id);
  if (!preset) throw Error('Preset desconhecido.');
  return {
    name: id + '_bar',
    value: {
      type: 'panel',
      size: preset.size,
      '$progress_value|default': 0.5,
      controls: [
        { background: { type: 'image', size: ['100%', '100%'], texture: preset.empty } },
        {
          fill: {
            type: 'image',
            size: ['100%', '100%'],
            texture: preset.full,
            ...(id === 'boss' ? { color: [0.7, 0.2, 0.8] } : {}),
            layer: 1,
            clip_direction: 'left',
            clip_ratio: '(1.0 - $progress_value)',
          },
        },
      ],
    },
  };
}
export function progressTargets(scene, selected) {
  return scene.items
    .filter(n => {
      const progress =
        n.value.renderer === 'progress_bar_renderer' ||
        Object.hasOwn(n.value, 'clip_ratio') ||
        (Array.isArray(n.value.bindings) ? n.value.bindings : []).some(
          b => (b.binding_name_override || b.target_property_name) === '#clip_ratio',
        );
      if (!progress) return false;
      for (let p = n; p?.key; p = p.parent) if (p.key === selected) return true;
      return false;
    })
    .slice(0, 64);
}
export function progressInspector({ targets, set, reset }) {
  const section = document.createElement('section');
  section.className = 'ins-group progress-inspector';
  const h = document.createElement('h3'),
    note = document.createElement('p');
  h.textContent = 'Barra de progresso · prévia';
  note.className = 'hint';
  note.textContent =
    'Controla apenas a prévia. 0% é vazia; 100% é cheia. Salvar o JSON não inclui este valor simulado.';
  section.append(h, note);
  for (const node of targets) {
    const label = document.createElement('label'),
      input = document.createElement('input'),
      out = document.createElement('output'),
      restore = document.createElement('button');
    input.type = 'range';
    input.min = 0;
    input.max = 100;
    input.step = 1;
    input.setAttribute('aria-label', 'Preenchimento · ' + (node.runtimeName || node.name));
    const total = Number(node.vars?.['#progress_bar_total_amount']),
      current = Number(node.vars?.['#progress_bar_current_amount']);
    const value =
      node.value.renderer === 'progress_bar_renderer'
        ? total > 0
          ? current / total
          : Number(node.vars?.['#preview_native_progress']) || 0
        : 1 - (Number(node.value.clip_ratio) || 0);
    input.value = Math.round(Math.max(0, Math.min(1, value)) * 100);
    out.value = input.value + '%';
    label.append(document.createTextNode(node.runtimeName || node.name), input, out);
    input.oninput = () => {
      out.value = input.value + '%';
      set(node, Number(input.value) / 100);
    };
    restore.textContent = 'Restaurar barra';
    restore.onclick = () => reset(node);
    section.append(label, restore);
  }
  return section;
}
