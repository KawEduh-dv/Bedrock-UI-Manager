import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Document, Registry, get, rootCandidates } from '../src/model.js';
import { layout } from '../src/layout.js';
import { dragRect } from '../src/drag.js';
import { localPropertiesPatch } from '../src/local-property.js';
import { constrainGesture, gestureLocks, gestureProperties, hasLocks } from '../src/gesture-edit.js';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();

const samplesRoot = vanillaRoot ? path.join(vanillaRoot, 'ui') : '';
const skip = fs.existsSync(samplesRoot)
  ? false
  : 'bloqueado pelo ambiente: defina STUDIO_SAMPLES com a pasta bedrock-samples';
const comments = text => {
  const found = [];
  for (const match of text.matchAll(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g))
    if (match[0][0] !== '"') found.push(match[0].trim());
  return found;
};
const random = seed => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
// Mesmo caminho do canvas: retângulo, trava de eixo, propriedades e gravação.
function gesture(name, text, item, dx, dy, handle) {
  const limited = constrainGesture(item, dragRect(item, dx, dy, handle), gestureLocks(item)),
    properties = gestureProperties(item, limited.rect, handle),
    copy = new Document({ name, text });
  if (Object.keys(properties).length) copy.editMany(localPropertiesPatch(copy, item, properties));
  return { copy, properties, limited };
}
// Definições com valor dinâmico próprio: a maioria não é raiz de tela, então entra pelo nome.
const dynamicDefinitions = data =>
  Object.entries(data)
    .filter(([, value]) => value && typeof value === 'object' && hasLocks(gestureLocks({ raw: value })))
    .slice(0, 3)
    .map(([name]) => ({ name }));
function assertAxesKept(title, before, after, locks, changed) {
  if (before === undefined) return;
  if (!Array.isArray(before)) {
    assert.deepEqual(after, before, title + ': valor dinâmico inteiro');
    return;
  }
  before.forEach((value, axis) => {
    if (locks[axis]) assert.deepEqual(after?.[axis], value, title + ': eixo dinâmico ' + axis);
    else if (!changed[axis]) assert.deepEqual(after?.[axis], value, title + ': eixo sem mudança ' + axis);
  });
}

test('mover e redimensionar controles reais só muda o eixo pedido, sem tocar em comentários', { skip }, () => {
  const files = fs.readdirSync(samplesRoot).filter(name => name.endsWith('.json')),
    documents = files.flatMap(name => {
      const text = fs.readFileSync(path.join(samplesRoot, name), 'utf8'),
        doc = new Document({ name, text });
      return doc.valid && doc.data && typeof doc.data === 'object' ? [{ name, text, doc }] : [];
    }),
    registry = new Registry();
  registry.set(documents.map(row => row.doc.data));
  const seen = { moved: 0, resized: 0, locked: 0, relative: 0, files: 0 };
  // Um arquivo a cada três mantém a variedade e deixa o teste rápido para a suíte unitária.
  const chosen = documents.filter(row => comments(row.text).length).filter((_, index) => index % 3 === 0);
  for (const { name, text, doc } of chosen) {
    const next = random(name.length * 31 + text.length),
      roots = [...rootCandidates(doc.data, registry).slice(0, 1), ...dynamicDefinitions(doc.data)],
      total = comments(text).length;
    let used = false;
    for (const root of roots) {
      let items;
      try {
        items = layout(doc.data, root.name, registry, 480, 270).items.filter(
          node => node.editable && ((node.w > 0 && node.h > 0) || hasLocks(gestureLocks(node))),
        );
      } catch {
        continue;
      }
      // Metade das rodadas procura valor dinâmico, que é minoria nos controles próprios do arquivo.
      const dynamic = items.filter(node => hasLocks(gestureLocks(node)));
      for (let round = 0; round < 6 && items.length; round++) {
        const pool = round % 2 && dynamic.length ? dynamic : items,
          item = pool[Math.floor(next() * pool.length)],
          title = name + ' ' + item.path.join('/'),
          locks = gestureLocks(item),
          own = get(doc.data, item.path);
        used = true;
        if (hasLocks(locks)) seen.locked++;
        if (
          [own.offset, own.size].some(value => Array.isArray(value) && value.some(v => typeof v === 'string'))
        )
          seen.relative++;
        const move = gesture(name, text, item, 7, 0, null);
        assert.equal(comments(move.copy.text).length, total, title + ': comentários ao mover');
        assert.equal(Object.hasOwn(move.properties, 'size'), false, title);
        const moved = get(move.copy.data, item.path);
        assertAxesKept(title, own.offset, moved.offset, locks.offset, [true, false]);
        assert.deepEqual(moved.size, own.size, title + ': mover mexeu no tamanho');
        if (move.properties.offset) seen.moved++;
        const resize = gesture(name, text, item, 0, 5, 's');
        assert.equal(comments(resize.copy.text).length, total, title + ': comentários ao redimensionar');
        const resized = get(resize.copy.data, item.path);
        assertAxesKept(title, own.size, resized.size, locks.size, [false, true]);
        assertAxesKept(title, own.offset, resized.offset, locks.offset, [false, true]);
        if (resize.properties.size) seen.resized++;
      }
    }
    if (used) seen.files++;
  }
  assert(seen.files > 20, 'poucos arquivos: ' + JSON.stringify(seen));
  assert(seen.moved > 100, 'poucos arrastes: ' + JSON.stringify(seen));
  assert(seen.resized > 100, 'poucas alças: ' + JSON.stringify(seen));
  assert(seen.locked > 20, 'poucos valores dinâmicos: ' + JSON.stringify(seen));
  assert(seen.relative > 20, 'poucos valores relativos: ' + JSON.stringify(seen));
});
