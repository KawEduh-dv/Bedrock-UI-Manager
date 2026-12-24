// UX-38: dentro de um campo (.field), a legenda de um botão de ícone só aparece com os rótulos das
// ferramentas ligados; antes, .field span vencia .studio-command-caption e mostrava a legenda.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-field-caption-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  // UX-38: botão de ícone dentro de um campo, com e sem rótulos.
  const caption = await p.evaluate(() => {
    const field = document.createElement('label');
    field.className = 'field';
    field.innerHTML =
      '<span>Campo</span><button type="button" class="studio-icon-action"><span class="studio-command-caption">Legenda</span></button>';
    document.querySelector('#inspector, main, body').append(field);
    const display = () => getComputedStyle(field.querySelector('.studio-command-caption')).display,
      label = getComputedStyle(field.querySelector('span')).display,
      had = document.body.classList.contains('studio-tool-labels');
    document.body.classList.remove('studio-tool-labels');
    const off = display();
    document.body.classList.add('studio-tool-labels');
    const on = display();
    document.body.classList.toggle('studio-tool-labels', had);
    field.remove();
    return { off, on, label };
  });
  assert.equal(caption.off, 'none', 'legenda visível dentro de .field sem rótulos');
  assert.notEqual(caption.on, 'none', 'legenda escondida dentro de .field com rótulos');
  assert.equal(caption.label, 'block', 'o rótulo do campo deixou de ser bloco');
  assert.deepEqual(errors, []);
  console.log('field caption ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
