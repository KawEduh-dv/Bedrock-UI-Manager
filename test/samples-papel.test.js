import test from 'node:test';
import assert from 'node:assert/strict';
import { Resources } from '../src/resources.js';

// BLD-21: o botão Exemplos Bedrock abre a base vanilla no Explorador, mas ela continua referência.
// O processo principal a registra como vanilla; o renderer não pode tratá-la como pack de projeto.
const base = 'C:/samples/resource_pack',
  pack = 'C:/meu_pack';
const folder = (root, role, extra = {}) => ({
  id: root,
  root,
  role,
  label: root.split('/').at(-1),
  files: [{ path: root + '/ui/hud_screen.json', relative: 'ui/hud_screen.json', source: root, role }],
  ...extra,
});

function resources(t) {
  globalThis.window = {
    studio: {
      index: async paths => paths.map(path => ({ path, text: '{"namespace":"hud"}' })),
      watchResources: async () => ({}),
    },
  };
  t.after(() => delete globalThis.window);
  return new Resources();
}

test('Exemplos Bedrock mostra a base como pasta aberta sem trocar o papel vanilla', async t => {
  const assets = resources(t);
  await assets.add(folder(base, 'vanilla'));
  await assets.add(folder(base, 'vanilla', { openAsProject: true }));
  assert.equal(assets.project, base, 'a base vira a pasta mostrada no Explorador');
  assert.equal(assets.sources.get(base).role, 'vanilla', 'o renderer usa o mesmo papel do processo principal');
  assert.equal(
    [...assets.sources.values()].filter(source => source.role === 'vanilla').length,
    1,
    'a base continua contando como vanilla enquanto está aberta',
  );
  assert.equal(assets.sources.get(base).base, undefined, 'a base não guarda uma cópia de si mesma');
});

test('abrir um pack depois de Exemplos Bedrock troca o projeto e mantém a base', async t => {
  const assets = resources(t);
  await assets.add(folder(base, 'vanilla', { openAsProject: true }));
  await assets.add(folder(pack, 'project'));
  assert.equal(assets.project, pack);
  assert.equal(assets.sources.get(base).role, 'vanilla');
  assert.equal(assets.sources.size, 2);
});
