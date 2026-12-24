import { Registry } from './model.js';
import { layout } from './layout.js';
import { missingTemplateVariables } from './export-validation.js';
export function presetContract(preset, registry, value = preset.value, globals = {}) {
  const data = { namespace: 'studio_contract', ['root@' + preset.ref]: value },
    r = new Registry();
  r.set([data, ...registry.documents]);
  const scene = layout(data, Object.keys(data)[1], r, 480, 270, globals),
    missing = [...new Set(missingTemplateVariables(scene.items).map(row => row.name))];
  return {
    missing,
    warnings: scene.warnings,
    controls: scene.items.length,
    classification: preset.classification || 'native',
    requirements: preset.requirements || '',
  };
}
export function uniquePresetNames(value, document) {
  const text = JSON.stringify(document.data),
    next = structuredClone(value);
  for (const key of ['$toggle_name', '$slider_name', '$text_box_name', '$dropdown_name'])
    if (typeof next[key] === 'string' && next[key].startsWith('studio_')) {
      const base = next[key];
      let name = base,
        index = 1;
      while (text.includes(JSON.stringify(name))) name = base + '_' + ++index;
      next[key] = name;
    }
  return next;
}
