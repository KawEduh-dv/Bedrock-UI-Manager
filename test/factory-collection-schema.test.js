import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { discoverCollectionSchemas } from '../src/collection-discovery.js';
import { schemaRows, scenarioRowLabel } from '../src/scenario-schema.js';

// Mesmo documento da auditoria: um stack com factory.control_name e uma factory com control_ids,
// os dois sem linhas simuladas, e o template fora da árvore.
const data = {
  namespace: 'fac',
  row: {
    type: 'label',
    text: '#row_text',
    size: [120, 12],
    bindings: [{ binding_type: 'collection', binding_collection_name: 'fac_rows', binding_name: '#row_text' }],
  },
  icon: {
    type: 'image',
    bindings: [{ binding_type: 'collection', binding_collection_name: 'fac_icons', binding_name: '#icon_texture', binding_name_override: '#texture' }],
  },
  main: {
    type: 'panel',
    size: ['100%', '100%'],
    controls: [
      { rows: { type: 'stack_panel', size: [140, 80], factory: { name: 'fac_factory', control_name: 'fac.row' }, collection_name: 'fac_rows' } },
      { sw: { type: 'factory', size: [140, 30], factory: { name: 'sw_factory', control_ids: { a: '@fac.icon' } }, collection_name: 'fac_icons' } },
    ],
  },
};

function schema() {
  const registry = new Registry();
  registry.set([data]);
  const scene = layout(data, 'main', registry, 480, 270, {}, { includeHidden: true });
  return discoverCollectionSchemas(scene, registry);
}

test('factory.control_name e control_ids expõem os campos do template da coleção', () => {
  const { collections } = schema();
  assert.equal(collections.get('fac_rows')?.fields.get('#row_text')?.kind, 'text');
  assert.equal(collections.get('fac_icons')?.fields.get('#icon_texture')?.kind, 'texture');
});

test('a lista do editor de cenários mostra o texto da entrada e nunca undefined', () => {
  const rows = schemaRows(schema().collections.get('fac_rows'), 2);
  assert.deepEqual(
    rows.map(row => scenarioRowLabel(row, schema().collections.get('fac_rows'))),
    ['Entrada 1', 'Entrada 2'],
  );
  for (const row of [{}, { '#score': 0.5 }, null]) assert.equal(typeof scenarioRowLabel(row, undefined), 'string');
  assert.equal(scenarioRowLabel({}, undefined), '(sem texto)');
});

test('grid com grid_item_template sem namespace continua expondo os campos do template local', () => {
  // A prévia aceita o nome local (registry.lookup usa o namespace do arquivo); a descoberta também precisa aceitar.
  for (const template of ['cell', 'grid_local.cell', '@grid_local.cell']) {
    const local = {
      namespace: 'grid_local',
      cell: {
        type: 'label',
        text: '#cell_text',
        size: [20, 10],
        bindings: [{ binding_type: 'collection', binding_collection_name: 'grid_items', binding_name: '#cell_text' }],
      },
      main: {
        type: 'panel',
        size: [200, 100],
        controls: [
          {
            grid: {
              type: 'grid',
              size: [100, 50],
              grid_dimensions: [0, 0],
              grid_item_template: template,
              collection_name: 'grid_items',
            },
          },
        ],
      },
    };
    const registry = new Registry();
    registry.set([local]);
    const scene = layout(local, 'main', registry, 480, 270, {}, { includeHidden: true });
    const fields = discoverCollectionSchemas(scene, registry).collections.get('grid_items')?.fields;
    assert.equal(fields?.get('#cell_text')?.kind, 'text', template);
  }
});
