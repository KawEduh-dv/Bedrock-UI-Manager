import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

// Coleção em factory sem linhas: o Editor de Cenários precisa achar o campo do template,
// listar as entradas pelo texto e gerar as linhas pela factory sem a mensagem de stack sem filho.
const data = {
  namespace: 'fac',
  row: {
    type: 'label',
    text: '#row_text',
    size: [120, 12],
    bindings: [{ binding_type: 'collection', binding_collection_name: 'fac_rows', binding_name: '#row_text' }],
  },
  main: {
    type: 'panel',
    size: ['100%', '100%'],
    controls: [
      {
        rows: {
          type: 'stack_panel',
          size: [140, 80],
          factory: { name: 'fac_factory', control_name: 'fac.row' },
          collection_name: 'fac_rows',
        },
      },
    ],
  },
};
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-factory-scenario-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(data => window.studioTest.addDocument({ name: 'factory_test.json', text: JSON.stringify(data, null, 2) }), data);
  await p.waitForFunction(() => window.studioTest.getScene()?.items.some(n => n.runtimeName === 'rows'));
  const original = await p.evaluate(() => window.studioTest.getDocument().text);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'rows'));
    t.dynamicScenarios.open();
  });
  const dialog = p.getByRole('dialog', { name: 'Editor de Cenários Dinâmicos', exact: true });
  const detected = await dialog
    .getByLabel('Coleção detectada no JSON UI', { exact: true })
    .evaluate(select => [...select.options].map(option => option.textContent));
  assert(detected.includes('fac_rows · 1 campos'), JSON.stringify(detected));
  await dialog.getByLabel('Coleção detectada no JSON UI', { exact: true }).selectOption('fac_rows');
  const entries = await dialog
    .getByLabel('Entradas do cenário', { exact: true })
    .evaluate(select => [...select.options].map(option => option.textContent));
  assert.deepEqual(entries, ['0 · Entrada 1', '1 · Entrada 2', '2 · Entrada 3']);
  await dialog.getByRole('button', { name: 'Aplicar à seleção (grid / stack)', exact: true }).click();
  const status = await dialog.textContent();
  assert(!/sem template/i.test(status), status);
  assert.match(status, /3 linhas geradas pela factory/);
  await p.waitForFunction(
    () => window.studioTest.getScene().items.filter(n => n.value.type === 'label' && /^Entrada \d$/.test(String(n.value.text))).length === 3,
    null,
    { timeout: 10000 },
  );
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().text), original);
  console.log('factory scenario: campo descoberto, lista com texto e 3 linhas geradas sem mudar o JSON');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
