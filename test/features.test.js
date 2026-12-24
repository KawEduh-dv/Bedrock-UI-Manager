import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { zipSync, strToU8, strFromU8, unzipSync } from 'fflate';
import { evaluate, identifier, scope } from '../src/expression.js';
import { Registry } from '../src/model.js';
import { layout, dimension } from '../src/layout.js';
import { Resources, parseLang } from '../src/resources.js';
import { nineSlices } from '../src/nineslice.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const { unpack, extractArchive, exportZip } = createRequire(import.meta.url)('../archive.cjs');
test('static expressions, scoped defaults, conditional variables and safe unknown expressions', () => {
  const vars = scope(scope({}, { '$name': 'hello', '$size': [10, 20], '$mode': true }), { '$name|default': 'wrong', variables: [{ requires: '$mode', '$name': 'yes' }] });
  assert.equal(evaluate("('prefix.' + $name)", vars), 'prefix.yes'); assert.deepEqual(evaluate('$size', vars), [10, 20]);
  assert.equal(evaluate('(not $mode)', vars), false); assert.equal(evaluate('(1 + 2 * 3 = 7)', vars), true);
  assert.equal(evaluate('(alert(1))', vars), '(alert(1))'); assert.equal(evaluate('(#unknown = 1)', vars), '(#unknown = 1)');
  assert.equal(identifier('$ref', { $ref: '#visible', '#visible': false }), '#visible');
});
test('dynamic @ references across namespaces use caller variables and conditional layouts', () => {
  const common = { namespace: 'common', screen: { type: 'screen', '$content|default': 'common.empty', controls: [{ 'content@$content': {} }] }, empty: { type: 'panel' } };
  const data = { namespace: 'custom', 'main@common.screen': { '$content': 'custom.body' }, body: { type: 'stack_panel', size: [100, '100%c'], controls: [{ first: { type: 'label', text: 'one', size: [100, 12] } }, { second: { type: 'label', text: 'two', size: [100, 12] } }] } };
  const registry = new Registry(); registry.set([data, common]);
  const scene = layout(data, 'main@common.screen', registry, 200, 100);
  assert.equal(scene.warnings.some(w => w.includes('Referência não resolvida')), false);
  assert.equal(scene.items[1].value.type, 'stack_panel'); assert.equal(scene.items[1].h, 24); assert.equal(scene.items[2].editable, false);
  assert.equal(dimension('100%cm + 5px', 300, 0, 24), 29);
});
test('LANG Unicode, equals signs, comments, multiline and locale fallback', () => {
  assert.deepEqual(parseLang('\uFEFF# comment\na=Olá=mundo\nb=linha\\ndois\t# comment\n'), { a: 'Olá=mundo', b: 'linha\ndois' });
  const resources = new Resources(); resources.languages.set('en_US', { key: 'Hello %s', fallback: 'Fallback' }); resources.languages.set('pt_BR', { key: 'Olá %1$s' });
  assert.equal(resources.translate('key', ['Alex']), 'Olá Alex'); assert.equal(resources.translate('fallback'), 'Fallback');
});
test('nine-slice keeps corner pixel dimensions and collapses undersized destinations safely', () => {
  const slices = nineSlices(18, 101, 200, 160, [8, 23, 8, 76], [18, 101]);
  assert.equal(slices.length, 9); assert.deepEqual(slices[0], { sx: 0, sy: 0, sw: 8, sh: 23, dx: 0, dy: 0, dw: 8, dh: 23 });
  assert.equal(slices[2].dx, 192); assert.equal(slices[8].dh, 76);
  for (const s of nineSlices(16, 16, 3, 2, 4)) assert(s.dw >= 0 && s.dh >= 0 && s.dx + s.dw <= 3 && s.dy + s.dh <= 2);
});
test('resource layers preserve vanilla dictionaries while overriding globals, LANG and namespace definitions', async () => {
  const texts = new Map([
    ['/base/ui/_global_variables.json', '{"$base":1,"$over":1}'], ['/custom/ui/_global_variables.json', '{"$over":2}'],
    ['/base/texts/pt_BR.lang', 'base=Base\nover=Antes'], ['/custom/texts/pt_BR.lang', 'over=Depois'],
    ['/base/ui/common.json', '{"namespace":"common","test":{"type":"label","text":"base"}}'],
    ['/custom/ui/override.json', '{"namespace":"common","test":{"type":"label","text":"custom"}}']
  ]);
  const oldWindow = globalThis.window;
  globalThis.window = { studio: { index: async files => files.map(path => ({ path, text: texts.get(path) })) } };
  try {
    const resources = new Resources();
    for (const [root, role] of [['/base', 'vanilla'], ['/custom', 'project']]) await resources.add({ root, role, files: [...texts.keys()].filter(p => p.startsWith(root + '/')).map(path => ({ path, relative: path.slice(root.length + 1), source: root, role, image: false })) });
    assert.equal(resources.globals.$base, 1); assert.equal(resources.globals.$over, 2);
    assert.equal(resources.translate('base'), 'Base'); assert.equal(resources.translate('over'), 'Depois');
    const reg = new Registry(); reg.set(resources.documents);
    assert.equal(reg.lookup('common.test', resources.documents.at(-1)).value.text, 'custom');
  } finally { globalThis.window = oldWindow; }
});
test('runtime bindings update arbitrary supported targets and leave original JSON unchanged', () => {
  const data = { namespace: 't', main: { type: 'label', text: '#title', alpha: 1, bindings: [{ binding_name: '#opacity', binding_name_override: '#alpha' }] } };
  const before = JSON.stringify(data), reg = new Registry();
  const scene = layout(data, 'main', reg, 100, 100, {}, { overrides: { '#title': 'Ao vivo', '#opacity': .25 } });
  assert.equal(scene.items[0].value.text, 'Ao vivo'); assert.equal(scene.items[0].alpha, .25); assert.equal(JSON.stringify(data), before);
  const alias = { namespace: 't', main: { type: 'label', text: '#title_alias', bindings: [{ binding_name: '#source_title', binding_name_override: '#title_alias' }] } };
  assert.equal(layout(alias, 'main', reg, 100, 100, {}, { overrides: { '#source_title': 'Título via binding' } }).items[0].value.text, 'Título via binding');
});
test('ZIP/MCPACK wrapper detection, extraction, preservation and export with unsaved edits', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-zip-test-'));
  try {
    const bytes = zipSync({ 'wrapper/ui/main.json': strToU8('{"namespace":"x"}'), 'wrapper/textures/ui/test.png': new Uint8Array([1, 2, 3]), 'wrapper/texts/pt_BR.lang': strToU8('key=Teste') });
    assert.deepEqual(unpack(bytes).roots, ['wrapper/']);
    const file = path.join(dir, 'test.mcpack'); await fs.writeFile(file, bytes);
    const result = await extractArchive(file, path.join(dir, 'imports'));
    const ui = path.join(result.roots[0], 'ui/main.json');
    const original=await fs.readFile(ui),unchanged=unzipSync(await exportZip(result.roots[0]));
    assert.deepEqual(unchanged['ui/main.json'],new Uint8Array(original),'export without edits must preserve the UI bytes');
    const sameText=unzipSync(await exportZip(result.roots[0],[{path:ui,text:original.toString('utf8')}]));
    assert.deepEqual(sameText['ui/main.json'],new Uint8Array(original),'an opened but unedited UI must remain byte-identical when included as an override');
    const output = unzipSync(await exportZip(result.roots[0], [{ path: ui, text: '{"namespace":"edited"}' }]));
    assert.equal(strFromU8(output['ui/main.json']), '{"namespace":"edited"}');
    assert.equal(strFromU8(output['texts/pt_BR.lang']), 'key=Teste'); assert.deepEqual([...output['textures/ui/test.png']], [1, 2, 3]);
    assert.throws(() => unpack(zipSync({ '../escape/ui/x.json': strToU8('{}') })), /Caminho inválido/);
    assert.throws(() => unpack(zipSync({ 'C:/ui/x.json': strToU8('{}') })), /Caminho inválido/);
  } finally { assert(dir.startsWith(path.join(os.tmpdir(), 'bui-zip-test-'))); await fs.rm(dir, { recursive: true, force: true }); }
});
