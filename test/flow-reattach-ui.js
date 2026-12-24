// INS-024: o botão "Anexar a um grid / stack irmão" do Inspector anexa de verdade.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-flow-reattach-'));
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const page = await app.firstWindow(),
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const t = window.studioTest,
      corner = { anchor_from: 'top_left', anchor_to: 'top_left' };
    t.addDocument({
      name: 'flow-reattach.json',
      text: JSON.stringify({
        namespace: 'anexar',
        main: {
          type: 'panel',
          size: [320, 200],
          controls: [
            {
              pilha: {
                type: 'stack_panel',
                size: [80, 120],
                ...corner,
                controls: [{ a: { type: 'panel', size: [80, 20] } }, { b: { type: 'panel', size: [80, 20] } }],
              },
            },
            { solto: { type: 'panel', size: [80, 20], offset: [0, 15], ...corner } },
          ],
        },
      }),
    });
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'solto'));
  });
  await page.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
  const attach = page.getByRole('button', { name: /^Anexar a um grid \/ stack irmão/ }).first();
  await attach.waitFor();
  assert.equal(await attach.textContent(), 'Anexar a um grid / stack irmão · pilha', 'O botão diz para qual layout vai');
  await attach.click();
  await page.waitForTimeout(300);
  const result = await page.evaluate(() => {
    const t = window.studioTest,
      data = t.getDocument().data.main;
    return {
      root: data.controls.map(e => Object.keys(e)[0]),
      kids: data.controls[0].pilha?.controls?.map(e => Object.keys(e)[0]),
      dirty: t.getDocument().dirty,
      toast: document.querySelector('#toast, .toast')?.textContent || '',
    };
  });
  assert.deepEqual(result.root, ['pilha'], 'O controle sai do painel: ' + JSON.stringify(result));
  assert.deepEqual(result.kids, ['a', 'solto', 'b'], 'Entra no stack na ordem da posição atual');
  assert.equal(result.dirty, true);
  await page.locator('#undo').click();
  assert.deepEqual(
    await page.evaluate(() => window.studioTest.getDocument().data.main.controls.map(e => Object.keys(e)[0])),
    ['pilha', 'solto'],
    'Desfazer devolve o controle ao painel',
  );
  assert.deepEqual(errors, []);
  console.log('PASS Anexar a um stack irmão grava, segue a ordem da posição e desfaz em um passo.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
