import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { propertyEnums, controlProperties, propertyMetadata } from '../src/ui-schema.js';
import { parseControlProperty } from '../src/control-properties.js';
import { Document, Registry } from '../src/model.js';
import { diagnoseDocument } from '../src/diagnostic-engine.js';

const catalog = JSON.parse(readFileSync(new URL('../src/wiki-ui-catalog.json', import.meta.url), 'utf8'));
const names = new Set([...Object.keys(catalog.properties), ...Object.keys(catalog.typeSections)]);
// Enums whose real values are property or control names.
const enumsOfNames = new Set(['anim_type', 'renderer', 'type']);
const realValues = { binding_condition: ['visible'] };
for (const side of ['left', 'right', 'up', 'down']) realValues['focus_navigation_mode_' + side] = ['custom', 'contained'];
const pollution = (property, value) => names.has(value) && !realValues[property]?.includes(value);

test('BIB-03: no enum offers a property or control name as a value', () => {
  for (const [property, rows] of Object.entries(catalog.properties)) {
    if (enumsOfNames.has(property)) continue;
    for (const row of rows) for (const value of row.values || []) assert.ok(!pollution(property, value), property + ' = ' + value);
  }
  for (const [property, values] of Object.entries(propertyEnums)) {
    if (enumsOfNames.has(property)) continue;
    for (const value of values) assert.ok(!pollution(property, value), property + ' = ' + value);
  }
});

test('BIB-03: enums match the values used by the official samples', () => {
  assert.deepEqual(propertyEnums.text_alignment, ['left', 'center', 'right']);
  assert.deepEqual(propertyEnums.orientation, ['vertical', 'horizontal']);
  assert.deepEqual(propertyEnums.clip_direction, ['down', 'left', 'right', 'up', 'center']);
  assert.deepEqual(propertyEnums.draggable, ['vertical', 'horizontal', 'both']);
  assert.equal(propertyEnums.backup_font_type, undefined);
  assert.equal(propertyMetadata('backup_font_type').kind, 'string');
});

test('BIB-03: tiled accepts true, false, x and y, like the samples', () => {
  assert.deepEqual(controlProperties.tiled.choices, ['true', 'false', 'x', 'y']);
  assert.equal(parseControlProperty('tiled', 'true'), true);
  assert.equal(parseControlProperty('tiled', 'false'), false);
  assert.equal(parseControlProperty('tiled', 'x'), 'x');
  assert.equal(parseControlProperty('tiled', 'y'), 'y');
  assert.throws(() => parseControlProperty('tiled', 'z'));
});

test('BIB-03: a value outside the known list warns and stays in the file', () => {
  const text = JSON.stringify({
    namespace: 'demo',
    a: { type: 'label', text: 'x', text_alignment: 'anchor_from' },
    b: { type: 'stack_panel', orientation: 'stack_panel' },
    c: { type: 'image', texture: 'textures/ui/x', tiled: 'x', clip_direction: 'left' },
    d: { type: 'label', text: 'x', text_alignment: '$align' },
  });
  const document = new Document({ text }),
    registry = new Registry();
  registry.set([document.data]);
  const issues = diagnoseDocument(document, registry).filter(issue => issue.code.startsWith('compatibility.'));
  assert.deepEqual(
    issues.map(issue => [issue.path.join('/'), issue.severity]),
    [
      ['a/text_alignment', 'warning'],
      ['b/orientation', 'warning'],
    ],
  );
  assert.match(issues[0].message, /anchor_from/);
  assert.equal(JSON.parse(document.text).a.text_alignment, 'anchor_from');
});

test('BIB-03: the warning about an unknown value has English text', async () => {
  globalThis.MutationObserver ??= class {
    observe() {}
  };
  globalThis.document ??= { body: {} };
  const { InterfaceLanguage } = await import('../src/i18n.js');
  const language = new InterfaceLanguage('en');
  const document = new Document({ text: '{"namespace":"demo","a":{"type":"label","text_alignment":"anchor_to"}}' }),
    registry = new Registry();
  registry.set([document.data]);
  const issue = diagnoseDocument(document, registry).find(item => item.code === 'compatibility.text_alignment');
  assert.equal(language.t(issue.message), 'Value outside the known list: text_alignment = "anchor_to"');
  assert.equal(language.t(issue.recommendation), 'The value was kept in the file. Known values: left, center, right');
});
