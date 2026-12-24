// Lista de diagnósticos, contador e status são sempre do documento ativo (UX-03, TEX-15).
//
//   node test/diagnostics-active-document-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launch, openFile, runCases, stubOpen, temp } from './unsaved-work-helpers.js';

const withBrokenReference = JSON.stringify(
  {
    namespace: 'com_erro',
    main: {
      type: 'panel',
      size: [100, 100],
      controls: [{ 'filho@nao_existe.controle': {} }, { outro: { type: 'label', text: 'a' } }],
    },
  },
  null,
  2,
);
const withBadAnchor = JSON.stringify(
  { namespace: 'ancora', main: { type: 'panel', size: [100, 100], anchor_from: 'meio' } },
  null,
  2,
);
const clean = JSON.stringify(
  { namespace: 'limpo', main: { type: 'panel', size: [100, 100] } },
  null,
  2,
);
const write = async (name, text) => {
  const file = path.join(temp, name);
  await fs.writeFile(file, text);
  return file;
};
const panel = p =>
  p.evaluate(() => {
    const test = window.studioTest,
      d = test.getDocument(),
      expected = test.diagnosticCache.get(d, test.registry, test.assets);
    return {
      name: d.name,
      title: document.getElementById('diagnostic-title').textContent,
      rows: [...document.querySelectorAll('#issues button')].map(row => row.textContent),
      count: document.getElementById('problem-count').textContent,
      status: document.getElementById('status').textContent,
      expected: expected.map(issue => issue.message),
    };
  });
const counts = rows => ({
  error: rows.filter(row => row.startsWith('●')).length,
  warning: rows.filter(row => row.startsWith('△')).length,
  info: rows.filter(row => row.startsWith('·')).length,
});
// Tudo que a lista mostra precisa ser do documento ativo, e nada do que ele tem pode faltar.
function assertBelongs(state, name) {
  assert.equal(state.name, name);
  for (const message of state.expected)
    assert(
      state.rows.some(row => row.includes(message)),
      name + ' sem "' + message + '": ' + state.rows.join(' | '),
    );
  assert.equal(state.title, 'DIAGNÓSTICOS · ' + state.rows.length);
  const { error, warning, info } = counts(state.rows);
  assert.equal(state.count, '● ' + error + '  △ ' + warning + '  · ' + info);
}
const openTab = async (p, name) => {
  await p.locator('#tabs .tab', { hasText: name }).click();
  await p.waitForFunction(
    name =>
      window.studioTest.getDocument().name === name && !document.querySelector('dialog.operation-preview[open]'),
    name,
  );
  await p.waitForTimeout(150);
};

await runCases(
  {
    async 'abrir e alternar mostra sempre o documento ativo'() {
      const { app, p, errors } = await launch('alternar');
      await openFile(app, p, await write('com_erro.json', withBrokenReference));
      let state = await panel(p);
      assertBelongs(state, 'com_erro.json');
      assert(
        state.rows.some(row => row.includes('nao_existe.controle')),
        state.rows.join(' | '),
      );
      assert(
        state.rows.every(row => !row.includes('dialog_background_hollow_1')),
        'lista ficou com o documento inicial',
      );

      await openFile(app, p, await write('ancora.json', withBadAnchor));
      state = await panel(p);
      assertBelongs(state, 'ancora.json');
      assert(
        state.rows.some(row => row.includes('Âncora não reconhecida')),
        state.rows.join(' | '),
      );
      assert(
        state.rows.every(row => !row.includes('nao_existe.controle')),
        'lista ficou com o arquivo anterior',
      );

      await openFile(app, p, await write('limpo.json', clean));
      state = await panel(p);
      assertBelongs(state, 'limpo.json');
      assert.equal(counts(state.rows).error, 0, state.rows.join(' | '));
      assert.equal(counts(state.rows).warning, 0, state.rows.join(' | '));

      for (const [name, text] of [
        ['com_erro.json', 'nao_existe.controle'],
        ['limpo.json', null],
        ['ancora.json', 'Âncora não reconhecida'],
        ['com_erro.json', 'nao_existe.controle'],
      ]) {
        await openTab(p, name);
        state = await panel(p);
        assertBelongs(state, name);
        if (text)
          assert(
            state.rows.some(row => row.includes(text)),
            state.rows.join(' | '),
          );
      }
      assert.deepEqual(errors, []);
    },
    async 'o status acompanha a aba ativa sem precisar editar'() {
      const { app, p, errors } = await launch('status');
      const broken = await write('quebrado.json', '{\n  "namespace": "q",\n');
      await openFile(app, p, await write('limpo.json', clean));
      await openFile(app, p, broken);
      assert.match((await panel(p)).status, /JSON inválido/);
      await openTab(p, 'limpo.json');
      assert.match((await panel(p)).status, /^Pronto/);
      await p.evaluate(() => {
        const d = window.studioTest.getDocument();
        d.edit(['main', 'size'], [120, 100]);
      });
      await openTab(p, 'quebrado.json');
      assert.match((await panel(p)).status, /JSON inválido/);
      await openTab(p, 'limpo.json');
      assert.match((await panel(p)).status, /rascunho|alterações|não salv/i);
      assert.deepEqual(errors, []);
    },
    async 'abrir pelo Explorador lista a textura ausente sem outra ação'() {
      const root = path.join(temp, 'pack');
      await fs.mkdir(path.join(root, 'ui'), { recursive: true });
      await fs.writeFile(
        path.join(root, 'manifest.json'),
        JSON.stringify({
          format_version: 2,
          header: { name: 'pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
          modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
        }),
      );
      await fs.writeFile(
        path.join(root, 'ui', 'main.json'),
        JSON.stringify(
          {
            namespace: 'pack_ui',
            main: {
              type: 'panel',
              size: [100, 100],
              controls: [{ falta: { type: 'image', texture: 'textures/ui/nao_existe_aqui', size: [10, 10] } }],
            },
          },
          null,
          2,
        ),
      );
      const { app, p, errors } = await launch('explorador');
      await stubOpen(app, [root]);
      await p.locator('#folder').click({ force: true });
      await p.waitForFunction(() => document.querySelectorAll('#files .addon-file-row').length > 0, null, {
        timeout: 30000,
      });
      const before = await panel(p);
      assert.equal(before.name, 'bem_vindo.json');
      const opened = await p.evaluate(() => {
        const rows = [...document.querySelectorAll('#files .addon-file-row.is-file')],
          file = rows.find(row => row.textContent.includes('main.json'));
        file?.click();
        return !!file;
      });
      assert.equal(opened, true, 'arquivo não apareceu no Explorador');
      await p.waitForFunction(
        () =>
          window.studioTest.getDocument()?.name === 'main.json' &&
          !document.querySelector('dialog.operation-preview[open]'),
        null,
        { timeout: 30000 },
      );
      const state = await panel(p);
      assertBelongs(state, 'main.json');
      assert(
        state.rows.some(row => row.includes('nao_existe_aqui')),
        state.rows.join(' | '),
      );
      assert(
        state.rows.every(row => !row.includes('dialog_background_hollow_1')),
        state.rows.join(' | '),
      );
      assert.deepEqual(errors, []);
    },
  },
  'diagnósticos do documento ativo',
);
