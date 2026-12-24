import test from 'node:test';
import assert from 'node:assert/strict';
import { Resources } from '../src/resources.js';

// Regressão: sem nenhuma fonte carregada (perfil limpo, sem base vanilla), os campos derivados
// só nasciam em rebuild() e o Inspector lançava TypeError ao selecionar qualquer controle.
test('Resources sem nenhuma fonte já expõe todos os campos derivados', () => {
  const assets = new Resources();
  assert.ok(assets.documentSources instanceof WeakMap);
  assert.equal(assets.documentSources.get({}), undefined);
  assert.deepEqual(assets.globalFiles, []);
  assert.deepEqual(assets.itemDefinitions, []);
  assert.ok(assets.contextNamespaces instanceof Map);
  assert.equal(typeof assets.revision, 'number');
});
