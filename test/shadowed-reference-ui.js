// Dois packs encobrem o mesmo arquivo da referência, com a aba dela aberta pelo primeiro.
// A aba não entra no registro do segundo pack, então o índice continua valendo para ela.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { openPartialPack } from './inherited-pack-fixture.js';

const session = await openPartialPack(),
  { p, app, errors, names, pack } = session;
try {
  await p.evaluate(() => {
    const t = window.studioTest;
    t.sourceTarget(t.getScene().items.find(n => n.runtimeName === 'titulo'));
    t.render();
  });
  const second = path.join(path.dirname(pack), 'segundo');
  await fs.mkdir(path.join(second, 'ui'), { recursive: true });
  await fs.cp(path.join(pack, 'manifest.json'), path.join(second, 'manifest.json'));
  await fs.writeFile(
    path.join(second, 'ui/tela.json'),
    '{\n  "namespace": "tela",\n  "menu": { "alpha": 0.9 }\n}\n',
  );
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
  }, second);
  await p.locator('#folder').click({ force: true });
  await p.waitForFunction(root => window.studioTest.assets.root?.toLowerCase() === root.toLowerCase(), second, {
    timeout: 60000,
  });
  await p
    .locator('.left')
    .getByRole('button', { name: /tela\.json/ })
    .first()
    .click();
  await p.waitForFunction(() => window.studioTest.getDocument().text.includes('0.9'));
  await p.waitForTimeout(800);
  const current = await names();
  assert(current.includes('titulo'), 'a composição perdeu o que vem da referência: ' + current);
  assert(current.includes('lista'));
  assert.deepEqual(errors, []);
  console.log('PASS aba da referência fora do registro não tira as definições dela da composição.');
} finally {
  await session.close();
}
