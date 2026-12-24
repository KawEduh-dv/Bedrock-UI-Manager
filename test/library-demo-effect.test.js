import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { imageFit, effectiveImageMode } from '../src/image-fit.js';
import { referenceCatalog, referenceExample } from '../src/reference-book-model.js';
import { propertyMetadata } from '../src/ui-schema.js';

// O que a prévia desenha de cada controle: área visível depois do recorte, visibilidade, ordem de
// desenho, encaixe da imagem (keep_ratio), suavização (bilinear) e os valores de pintura que o
// renderer lê. Valor igual ao padrão da wiki conta como ausente, porque desenha igual.
const paint = ['texture', 'color', 'alpha', 'text', 'text_alignment', 'font_size', 'font_scale_factor', 'shadow', 'localize', 'uv', 'uv_size', 'tiled', 'nineslice_size', 'clip_ratio'];
function drawn(data) {
  const registry = new Registry();
  registry.set([data]);
  const scene = layout(data, 'main', registry, 320, 180, {}, { includeHidden: true, playback: { enabled: true, time: 0.5, event: 'screen.enter' } });
  const order = [...scene.items].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0)).map(n => n.runtimeName);
  const rows = scene.items
    .map(n => {
      const fit = n.value.type === 'image' ? imageFit(n.w, n.h, 16, 16, effectiveImageMode(n.value)) : null;
      const area = n.clip
        ? [Math.max(n.x, n.clip.x), Math.max(n.y, n.clip.y), Math.min(n.x + n.w, n.clip.x + n.clip.w), Math.min(n.y + n.h, n.clip.y + n.clip.h)]
        : [n.x, n.y, n.x + n.w, n.y + n.h];
      const values = paint
        .filter(key => n.value[key] !== undefined && JSON.stringify(n.value[key]) !== JSON.stringify(propertyMetadata(key).documentedDefault))
        .map(key => [key, n.value[key]]);
      return JSON.stringify([
        n.runtimeName,
        area.map(Math.round),
        !!n.hidden,
        order.indexOf(n.runtimeName),
        fit && [fit.w, fit.h].map(Math.round),
        n.value.bilinear === true,
        values,
      ]);
    })
    .sort();
  return { rows, warnings: scene.warnings };
}
// Tira a propriedade do controle de exemplo: a demonstração precisa desenhar diferente sem ela.
function without(data, name) {
  const copy = structuredClone(data);
  const visit = value => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) return value.forEach(visit);
    if (value.example && typeof value.example === 'object') delete value.example[name];
    Object.values(value).forEach(visit);
  };
  visit(copy.main);
  return copy;
}

test('demonstrações de propriedade desenham diferente com e sem a propriedade', () => {
  const same = [];
  for (const entry of referenceCatalog().filter(row => row.category === 'property')) {
    const data = referenceExample(entry);
    // enabled muda a entrada e localize precisa de um arquivo de idioma: a prévia não desenha a diferença.
    if (!data || ['enabled', 'localize'].includes(entry.name)) continue;
    if (JSON.stringify(drawn(data).rows) === JSON.stringify(drawn(without(data, entry.name)).rows)) same.push(entry.name);
  }
  assert.deepEqual(same, []);
});

test('demonstração de binding usa valor pelo tipo, e #visible esconde o controle ligado', () => {
  const catalog = referenceCatalog();
  const demo = name => referenceExample(catalog.find(row => row.id === 'property:' + name || row.name === name));
  assert.doesNotMatch(JSON.stringify(catalog.filter(row => row.category === 'binding').map(referenceExample)), /valor simulado/);
  const visible = demo('#visible');
  const scene = drawn(visible).rows.map(row => JSON.parse(row));
  assert(scene.some(row => row[0] === 'example' && row[2] === true), 'o controle ligado a #visible = false fica escondido');
  assert(scene.some(row => row[0] === 'reference' && row[2] === false), 'o controle de referência continua visível');
  assert.match(JSON.stringify(demo('#slider_value')), /"#slider_value":0\.5/);
});

test('demonstração da curva spring traz o aviso de que a prévia é linear', () => {
  const data = referenceExample({ category: 'easing', name: 'spring' });
  assert(drawn(data).warnings.some(warning => /spring/.test(warning)));
});
