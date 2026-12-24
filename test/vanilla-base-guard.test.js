// BLD-27 (D29): teste de interface que usa a base vanilla, seja pelo exemplo completo do
// bem_vindo.json (moldura e botão do jogo), seja por common_buttons, fica bloqueado numa máquina
// sem a base, com o motivo, em vez de reprovar. Aqui a base some do ambiente e o Electron aponta
// para uma pasta vazia: se o teste não se bloquear antes de abrir o aplicativo, ele falha ao abrir
// e sai com outro código.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLOCKED_EXIT_CODE, BLOCKED_PREFIX } from './environment.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dependents = [
  'variables-definitions-ui.js',
  'toggle-visibility-pick-ui.js',
  'create-drag-ui.js',
  'anvil-selection-p0-ui.js',
  'container-selection-ui.js',
  'referenced-editing-ui.js',
  'inherited-code-caret-ui.js',
  'draw-controls-ui.js',
  'native-hover-ui.js',
];

function run(file, env) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path.join('test', file)], {
      cwd: root,
      env,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', data => (output += data));
    child.stderr.on('data', data => (output += data));
    const timer = setTimeout(() => child.kill(), 60000);
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code, output });
    });
  });
}

test('sem a base vanilla, os testes que dependem dela ficam bloqueados com o motivo', async t => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-no-base-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  const env = {
    ...process.env,
    USERPROFILE: temp,
    HOME: temp,
    ELECTRON_OVERRIDE_DIST_PATH: path.join(temp, 'sem-electron'),
  };
  for (const name of ['STUDIO_SAMPLES', 'STUDIO_EXECUTABLE', 'OneDrive', 'OneDriveConsumer', 'OneDriveCommercial'])
    delete env[name];
  const rows = await Promise.all(dependents.map(async file => ({ file, ...(await run(file, env)) })));
  const wrong = rows
    .filter(row => row.code !== BLOCKED_EXIT_CODE || !row.output.includes(BLOCKED_PREFIX + 'Base vanilla'))
    .map(row => row.file + ' saiu com ' + row.code + ': ' + row.output.trim().split(/\r?\n/)[0]?.slice(0, 160));
  assert.deepEqual(wrong, []);
});
